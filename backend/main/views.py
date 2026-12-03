from datetime import timedelta
from rest_framework import status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework_simplejwt.tokens import RefreshToken
from django.utils import timezone
from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.http import HttpResponse
from django.core.mail import send_mail
from django.conf import settings
from django.utils.crypto import get_random_string
from django.template.loader import render_to_string
from drf_spectacular.utils import extend_schema, OpenApiParameter, OpenApiExample
from drf_spectacular.types import OpenApiTypes
from .models import (
    User,
    Quiz,
    Question,
    Option,
    Attempt,
    Certification,
    Device,
    IP,
    QuizSession,
    PlatformSettings,
    PointTransaction,
    Badge,
    UserBadge,
    QuizFeedback,
    ThemePoll,
    ThemeOption,
    ThemeVote,
)
from .serializers import (
    UserRegistrationSerializer, UserUpdateSerializer, UserLoginSerializer, UserProfileSerializer,
    QuizListSerializer, QuizDetailSerializer, QuizCreateSerializer, QuizAdminSerializer, QuizAdminUpdateSerializer,
    AttemptSubmitSerializer, AttemptResultSerializer, AttemptHistorySerializer, CertificationSerializer,
    UserListSerializer, StatsSerializer, PlatformSettingsSerializer,
    BadgeSerializer, QuizFeedbackSerializer, ThemePollSerializer, ThemePollCreateUpdateSerializer,
    _build_media_url, _user_has_passed_quiz,
)
from .gamification import (
    award_points,
    compute_user_metrics,
    ensure_default_badges,
    ensure_user_points_synced,
    evaluate_and_unlock_badges,
    process_quiz_attempt_rewards,
    sync_all_students_retroactive_rewards,
)
from .utils import (
    generate_certification_files,
    generate_certification_png,
    generate_certification_pdf,
)
from .permissions import IsAdmin, IsStudent, IsOwnerOrAdmin, IsAdminOrReadOnly, IsStudentOrAdmin


def _extract_client_ip(request):
    for header in ('HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'):
        value = request.META.get(header)
        if value:
            if header == 'HTTP_X_FORWARDED_FOR':
                value = value.split(',')[0].strip()
            if value:
                return value
    return None


def _detect_geoip_country(request):
    """Détecte le pays via GeoLite2 si la base locale est présente, sans jamais bloquer l'auth."""
    import os
    ip_address = _extract_client_ip(request)
    if not ip_address or ip_address in ('127.0.0.1', '::1', '0.0.0.0'):
        return None, None
    try:
        import geoip2.database
        geoip_db_path = os.path.join(settings.BASE_DIR, 'main', 'geoip', 'GeoLite2-City.mmdb')
        if not os.path.exists(geoip_db_path):
            return None, None
        with geoip2.database.Reader(geoip_db_path) as reader:
            response = reader.city(ip_address)
            country_name = response.country.names.get('fr') or response.country.name
            country_code = response.country.iso_code
            if country_name:
                return country_name[:100], (country_code or '')[:5] or None
    except Exception:
        return None, None
    return None, None


# --- Authentication Views ---
@extend_schema(
    tags=['Authentication'],
    summary='Inscription d\'un nouvel utilisateur',
    description='Crée un nouveau compte étudiant sur la plateforme avec optionnellement une photo de profil, numéro de téléphone et pays',
    request=UserRegistrationSerializer,
    responses={201: UserProfileSerializer}
)
class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()

            if not user.country:
                detected_country, detected_code = _detect_geoip_country(request)
                if detected_country:
                    user.country = detected_country
                    user.country_code = detected_code

            # Générer un code de vérification
            verification_code = get_random_string(6, allowed_chars='0123456789')
            user.verification_code = verification_code
            user.verification_code_created_at = timezone.now()
            user.is_verified = False
            user.is_active = True  # Désactiver le compte jusqu'à vérification
            user.save()
            
            # Envoyer l'email de vérification
            try:
                # Rendre le template HTML
                html_message = render_to_string('verification_email.html', {
                    'verification_code': verification_code
                })
                
                send_mail(
                    'Vérification de votre compte IT HUB Certification',
                    '',  # Message texte vide car on utilise HTML
                    settings.EMAIL_HOST_USER,
                    [user.email],
                    html_message=html_message,
                    fail_silently=False,
                )
            except Exception as e:
                # En cas d'erreur d'envoi d'email, réactiver le compte pour le développement
                user.is_active = True
                user.save()
                print(f"Erreur lors de l'envoi de l'email: {e}")
            
            return Response({
                'message': 'Un code de vérification a été envoyé à votre email',
                'email': user.email
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@extend_schema(
    tags=['Authentication'],
    summary='Demander la réinitialisation du mot de passe',
    description='Envoie un code de réinitialisation par email',
    request={
        'type': 'object',
        'properties': {
            'email': {'type': 'string'}
        }
    },
    responses={200: {'message': 'Un code de réinitialisation a été envoyé à votre email'}}
)
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def forgot_password(request):
    email = request.data.get('email')
    
    if not email:
        return Response({'error': 'Email requis'}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        user = User.objects.get(email=email)
        
        # Générer un code de réinitialisation
        reset_code = get_random_string(6, allowed_chars='0123456789')
        user.reset_password_code = reset_code
        user.reset_password_code_created_at = timezone.now()
        user.save()
        
        # Rendre le template HTML
        html_message = render_to_string('reset_password_email.html', {
            'reset_code': reset_code
        })
        
        # Envoyer l'email de réinitialisation
        send_mail(
            'Réinitialisation de votre mot de passe IT HUB Certification',
            '',
            settings.EMAIL_HOST_USER,
            [user.email],
            html_message=html_message,
            fail_silently=False,
        )
        
        return Response({
            'message': 'Un code de réinitialisation a été envoyé à votre email',
            'email': user.email
        }, status=status.HTTP_200_OK)
        
    except User.DoesNotExist:
        # Pour des raisons de sécurité, ne pas révéler si l'email existe ou non
        return Response({
            'message': 'Si cet email existe, un code de réinitialisation a été envoyé'
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({'error': 'Erreur lors de l\'envoi de l\'email'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@extend_schema(
    tags=['Authentication'],
    summary='Vérifier le code de réinitialisation',
    description='Vérifie le code de réinitialisation et permet de changer le mot de passe',
    request={
        'type': 'object',
        'properties': {
            'email': {'type': 'string'},
            'code': {'type': 'string'},
            'new_password': {'type': 'string'}
        }
    },
    responses={200: {'message': 'Mot de passe réinitialisé avec succès'}}
)
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def reset_password(request):
    email = request.data.get('email')
    code = request.data.get('code')
    new_password = request.data.get('new_password')
    
    if not email or not code or not new_password:
        return Response({'error': 'Email, code et nouveau mot de passe requis'}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        user = User.objects.get(email=email)
        
        # Vérifier si le code est correct
        if user.reset_password_code != code:
            return Response({'error': 'Code de réinitialisation incorrect'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Vérifier si le code a expiré (15 minutes)
        if user.reset_password_code_created_at:
            expiration_time = user.reset_password_code_created_at + timezone.timedelta(minutes=15)
            if timezone.now() > expiration_time:
                return Response({'error': 'Code de réinitialisation expiré'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Réinitialiser le mot de passe
        user.set_password(new_password)
        user.reset_password_code = None
        user.reset_password_code_created_at = None
        user.save()
        
        return Response({
            'message': 'Mot de passe réinitialisé avec succès'
        }, status=status.HTTP_200_OK)
        
    except User.DoesNotExist:
        return Response({'error': 'Utilisateur non trouvé'}, status=status.HTTP_404_NOT_FOUND)


@extend_schema(
    tags=['Authentication'],
    summary='Vérifier l\'email',
    description='Vérifie l\'email de l\'utilisateur avec le code de vérification',
    request={
        'type': 'object',
        'properties': {
            'email': {'type': 'string'},
            'code': {'type': 'string'}
        }
    },
    responses={200: {'message': 'Email vérifié avec succès'}}
)
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def verify_email(request):
    email = request.data.get('email')
    code = request.data.get('code')
    
    if not email or not code:
        return Response({'error': 'Email et code requis'}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        user = User.objects.get(email=email)
        
        # Vérifier si le code est correct et n'a pas expiré (24 heures)
        if user.verification_code != code:
            return Response({'error': 'Code de vérification incorrect'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Vérifier si le code a expiré (15 minutes)
        if user.verification_code_created_at:
            expiration_time = user.verification_code_created_at + timezone.timedelta(minutes=15)
            if timezone.now() > expiration_time:
                return Response({'error': 'Code de vérification expiré'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Vérifier l'email
        user.is_verified = True
        user.is_active = True
        user.verification_code = None
        user.verification_code_created_at = None
        user.save()
        
        # Générer les tokens JWT
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'message': 'Email vérifié avec succès',
            'user': UserProfileSerializer(user, context={'request': request}).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        }, status=status.HTTP_200_OK)
        
    except User.DoesNotExist:
        return Response({'error': 'Utilisateur non trouvé'}, status=status.HTTP_404_NOT_FOUND)


@extend_schema(
    tags=['Authentication'],
    summary='Connexion utilisateur',
    description='Authentifie un utilisateur et retourne les tokens JWT',
    request=UserLoginSerializer,
    responses={200: UserProfileSerializer}
)
class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        # Vérifier si l'email est vérifié
        if serializer.is_valid() and not serializer.validated_data['user'].is_verified:
            # Générer un nouveau code de vérification
            verification_code = get_random_string(6, allowed_chars='0123456789')
            serializer.validated_data['user'].verification_code = verification_code
            serializer.validated_data['user'].verification_code_created_at = timezone.now()
            serializer.validated_data['user'].save()

            # Rendre le template HTML
            html_message = render_to_string('verification_email.html', {
                'verification_code': verification_code
            })

            # Envoyer l'email de vérification
            send_mail(
                'Vérification de votre email IT HUB Certification',
                '',
                settings.EMAIL_HOST_USER,
                [serializer.validated_data['user'].email],
                html_message=html_message,
                fail_silently=False,
            )

            return Response({
                'message': 'Email non vérifié. Un nouveau code de vérification a été envoyé.',
                'email_verified': False,
                'redirect_to':'/app/verify-email',
                'email': serializer.validated_data['user'].email
            }, status=status.HTTP_200_OK)
        # elif not serializer.is_valid() and serializer.validated_data['user'].is_verified :
        #     return Response({
        #         'message': 'Désolé votre compte à été désactivé, contactez un administrateur.',
        #         'is_active': False,
        #     }, status=status.HTTP_200_OK)
        if serializer.is_valid() and serializer.validated_data['user'].is_verified:
            user = serializer.validated_data['user']
            if user.role == 'student' and not user.country and not user.country_confirmed:
                detected_country, detected_code = _detect_geoip_country(request)
                if detected_country:
                    user.country = detected_country
                    user.country_code = detected_code
                    user.save(update_fields=['country', 'country_code'])
            ensure_user_points_synced(user)
            user.refresh_from_db()

            refresh = RefreshToken.for_user(user)
            return Response({
                'user': UserProfileSerializer(user, context={'request': request}).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@extend_schema(
    tags=['Authentication'],
    summary='Rafraîchir le token d\'accès',
    description='Génère un nouveau token d\'accès à partir d\'un refresh token',
    request={
        'application/json': {
            'type': 'object',
            'properties': {
                'refresh': {'type': 'string', 'description': 'Refresh token JWT'}
            },
            'required': ['refresh']
        }
    },
    responses={
        200: {
            'type': 'object',
            'properties': {
                'access': {'type': 'string', 'description': 'Nouveau token d\'accès'}
            }
        }
    }
)
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def token_refresh(request):
    try:
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response({'error': 'Refresh token requis'}, status=status.HTTP_400_BAD_REQUEST)
        
        refresh = RefreshToken(refresh_token)
        return Response({
            'access': str(refresh.access_token),
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({'error': 'Token invalide'}, status=status.HTTP_401_UNAUTHORIZED)


@extend_schema(
    tags=['Authentication'],
    summary='Profil utilisateur',
    description='Retourne les informations du profil de l\'utilisateur connecté',
    responses={200: UserProfileSerializer}
)
class ProfileView(APIView):
    permission_classes = [IsStudentOrAdmin]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    
    def get(self, request):
        ensure_user_points_synced(request.user)
        request.user.refresh_from_db()
        serializer = UserProfileSerializer(request.user, context={'request': request})
        return Response(serializer.data)
    
    @extend_schema(
        request=UserProfileSerializer,
        responses={200: UserProfileSerializer}
    )
    def patch(self, request):
        serializer = UserProfileSerializer(
            request.user,
            data=request.data,
            partial=True,
            context={'request': request},
        )
        if serializer.is_valid():
            serializer.save()
            evaluate_and_unlock_badges(request.user)
            request.user.refresh_from_db()
            refreshed = UserProfileSerializer(request.user, context={'request': request})
            return Response(refreshed.data)
        return Response(serializer.errors, status=400)


@extend_schema(
    tags=['Authentication'],
    summary='Changer le mot de passe',
    description='Permet à l\'utilisateur connecté de changer son mot de passe',
    request={
        'type': 'object',
        'properties': {
            'old_password': {'type': 'string'},
            'new_password': {'type': 'string'},
            'new_password_confirm': {'type': 'string'}
        },
        'required': ['old_password', 'new_password', 'new_password_confirm']
    },
    responses={200: {'type': 'object', 'properties': {'success': {'type': 'boolean'}}}}
)
class ChangePasswordView(APIView):
    permission_classes = [IsStudentOrAdmin]
    
    def post(self, request):
        old_password = request.data.get('old_password')
        new_password = request.data.get('new_password')
        new_password_confirm = request.data.get('new_password_confirm')
        
        if not old_password or not new_password or not new_password_confirm:
            return Response({'error': 'Tous les champs sont requis'}, status=400)
        
        if new_password != new_password_confirm:
            return Response({'error': 'Les mots de passe ne correspondent pas'}, status=400)
        
        if not request.user.check_password(old_password):
            return Response({'error': 'L\'ancien mot de passe est incorrect'}, status=400)
        
        request.user.set_password(new_password)
        request.user.save()
        
        return Response({'success': True})


# --- Quiz Views (Student) ---
@extend_schema(
    tags=['Student Portal'],
    summary='Lister les quiz disponibles',
    description='Retourne la liste des quiz actifs et non expirés',
    responses={200: QuizListSerializer}
)
class QuizListView(ListAPIView):
    serializer_class = QuizListSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return Quiz.objects.filter(is_active=True, expiration_date__gt=timezone.now())


@extend_schema(
    tags=['Student Portal'],
    summary='Détails d\'un quiz',
    description='Retourne les détails d\'un quiz avec les questions (sans les bonnes réponses)',
    responses={200: QuizDetailSerializer}
)
def _get_or_create_active_session(user, quiz):
    now = timezone.now()
    active_sessions = QuizSession.objects.filter(
        user=user,
        quiz=quiz,
        is_completed=False,
    ).order_by('-started_at')

    for existing in active_sessions:
        if now <= existing.expires_at:
            return existing
        existing.is_completed = True
        existing.completed_at = now
        existing.save(update_fields=['is_completed', 'completed_at'])

    return QuizSession.objects.create(
        user=user,
        quiz=quiz,
        expires_at=now + timedelta(minutes=quiz.timer_minutes),
        answers={},
    )


def _build_question_review(quiz, answers_dict):
    answers_map = answers_dict if isinstance(answers_dict, dict) else {}
    review = []
    for question in quiz.questions.prefetch_related('options').order_by('order'):
        qid = str(question.id)
        selected_id = answers_map.get(qid)
        options_list = []
        correct_option = None
        selected_option = None

        for opt in question.options.all():
            opt_id = str(opt.id)
            if opt.is_correct and correct_option is None:
                correct_option = opt
            if selected_id and opt_id == str(selected_id):
                selected_option = opt
            options_list.append({
                'id': opt_id,
                'text': opt.text,
            })

        correct_id = str(correct_option.id) if correct_option else None
        is_correct = bool(selected_option and correct_id and str(selected_option.id) == correct_id)
        review.append({
            'question_id': qid,
            'order': question.order,
            'text': question.text,
            'selected_option_id': str(selected_option.id) if selected_option else None,
            'selected_option_text': selected_option.text if selected_option else None,
            'correct_option_id': correct_id,
            'correct_option_text': correct_option.text if correct_option else None,
            'is_correct': is_correct,
            'options': options_list,
        })
    return review


class QuizDetailView(RetrieveAPIView):
    serializer_class = QuizDetailSerializer
    permission_classes = [IsStudent]
    lookup_field = 'id'

    def get_queryset(self):
        return Quiz.objects.filter(is_active=True, expiration_date__gt=timezone.now())

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        data = dict(serializer.data)

        has_passed = _user_has_passed_quiz(request.user, instance)
        data['has_passed'] = has_passed

        attempt_count = Attempt.objects.filter(user=request.user, quiz=instance).count()
        if not has_passed and attempt_count < instance.max_attempts:
            session = _get_or_create_active_session(request.user, instance)
            data['session'] = {
                'id': str(session.id),
                'started_at': session.started_at.isoformat(),
                'expires_at': session.expires_at.isoformat(),
                'remaining_seconds': session.remaining_seconds,
                'saved_answers': session.answers or {},
            }
        return Response(data)


@extend_schema(
    tags=['Student Portal'],
    summary='Sauvegarder la progression d\'une session de quiz',
    description='Enregistre les réponses intermédiaires d\'un étudiant sur sa session active',
)
@api_view(['PATCH'])
@permission_classes([IsStudent])
def quiz_session_progress(request, id):
    try:
        quiz = Quiz.objects.get(id=id)
    except Quiz.DoesNotExist:
        return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)

    if _user_has_passed_quiz(request.user, quiz):
        return Response(
            {'error': 'Vous avez déjà validé ce quiz.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    session = (
        QuizSession.objects
        .filter(user=request.user, quiz=quiz, is_completed=False)
        .order_by('-started_at')
        .first()
    )
    if not session:
        return Response({'error': 'Aucune session active'}, status=status.HTTP_404_NOT_FOUND)

    answers = request.data.get('answers')
    if not isinstance(answers, dict):
        return Response({'error': 'Format de réponses invalide'}, status=status.HTTP_400_BAD_REQUEST)

    session.answers = answers
    session.save(update_fields=['answers'])
    return Response({
        'remaining_seconds': session.remaining_seconds,
        'saved_answers': session.answers,
    })


@extend_schema(
    tags=['Student Portal'],
    summary='Soumettre une tentative de quiz',
    description='Enregistre les réponses d\'un utilisateur à un quiz et calcule le score',
    request=AttemptSubmitSerializer,
    responses={
        201: {
            'type': 'object',
            'properties': {
                'attempt': {'type': 'object', 'description': 'Détails de la tentative'},
                'correct_answers': {'type': 'object', 'description': 'Carte des bonnes réponses'},
                'question_review': {'type': 'array', 'description': 'Correction détaillée par question'},
                'remaining_attempts': {'type': 'integer', 'description': 'Tentatives restantes'},
                'certification_obtained': {'type': 'boolean', 'description': 'Attestation obtenue'}
            }
        }
    }
)
class QuizAttemptView(APIView):
    permission_classes = [IsStudent]

    def post(self, request, id):
        try:
            quiz = Quiz.objects.get(id=id)
            
            # Check if quiz is available
            if not quiz.is_available:
                return Response(
                    {'error': 'Ce quiz n\'est pas disponible'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Bloquer toute nouvelle tentative si l'étudiant a déjà validé ce quiz
            if _user_has_passed_quiz(request.user, quiz):
                return Response(
                    {'error': 'Vous avez déjà validé ce quiz. Une nouvelle tentative n’est plus autorisée.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Check max attempts
            attempt_count = Attempt.objects.filter(user=request.user, quiz=quiz).count()
            if attempt_count >= quiz.max_attempts:
                return Response(
                    {'error': 'Nombre maximum de tentatives atteint'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            now = timezone.now()
            active_session = (
                QuizSession.objects
                .filter(user=request.user, quiz=quiz, is_completed=False)
                .order_by('-started_at')
                .first()
            )
            if active_session and now > active_session.expires_at + timedelta(seconds=25):
                active_session.is_completed = True
                active_session.completed_at = now
                active_session.save(update_fields=['is_completed', 'completed_at'])
                return Response(
                    {'error': 'Le temps imparti pour cette évaluation est dépassé.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            
            # Validate answers
            serializer = AttemptSubmitSerializer(data=request.data)
            if not serializer.is_valid():
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            
            answers = serializer.validated_data['answers']
            
            # Calculate score
            total_questions = quiz.questions.count()
            if total_questions == 0:
                return Response(
                    {'error': 'Ce quiz n\'a pas de questions'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            correct_answers = 0
            correct_answers_data = {}
            
            for question in quiz.questions.all():
                question_id = str(question.id)
                correct_option = question.options.filter(is_correct=True).first()
                
                if correct_option:
                    correct_answers_data[question_id] = correct_option.id
                    if answers.get(question_id) == correct_option.id:
                        correct_answers += 1
            
            score_percentage = int((correct_answers / total_questions) * 100)
            passed = score_percentage >= quiz.min_score_percentage
            
            # Create attempt
            attempt = Attempt.objects.create(
                user=request.user,
                quiz=quiz,
                score=score_percentage,
                passed=passed,
                answers=answers
            )

            if active_session:
                active_session.answers = answers
                active_session.is_completed = True
                active_session.completed_at = now
                active_session.save(update_fields=['answers', 'is_completed', 'completed_at'])
            
            # Create certification if passed and doesn't exist
            certification = None
            certification_created = False
            if passed:
                certification, certification_created = Certification.objects.get_or_create(
                    user=request.user,
                    quiz=quiz,
                    defaults={'obtained_date': timezone.now()}
                )
                has_png = bool(certification.png_file and certification.png_file.storage.exists(certification.png_file.name))
                has_pdf = bool(certification.pdf_file and certification.pdf_file.storage.exists(certification.pdf_file.name))
                if certification_created or not has_png or not has_pdf:
                    generate_certification_files(certification)

            rewards = process_quiz_attempt_rewards(
                request.user,
                quiz,
                attempt,
                certification_created,
            )

            remaining_attempts = 0 if passed else max(0, quiz.max_attempts - (attempt_count + 1))
            question_review = _build_question_review(quiz, answers)

            return Response({
                'attempt': AttemptResultSerializer(attempt).data,
                'correct_answers': correct_answers_data,
                'question_review': question_review,
                'remaining_attempts': remaining_attempts,
                'already_passed': passed,
                'certification_obtained': certification is not None,
                'points_earned': rewards['points_earned'],
                'total_points': rewards['total_points'],
                'rewards_breakdown': rewards['rewards_breakdown'],
                'newly_unlocked_badges': rewards['newly_unlocked_badges'],
            }, status=status.HTTP_201_CREATED)
            
        except Quiz.DoesNotExist:
            return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)


@extend_schema(
    tags=['Student Portal'],
    summary='Historique des tentatives de l\'étudiant',
    description='Retourne toutes les tentatives passées de l\'étudiant connecté',
    responses={200: AttemptHistorySerializer(many=True)}
)
class AttemptListView(ListAPIView):
    serializer_class = AttemptHistorySerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return Attempt.objects.filter(user=self.request.user).select_related('quiz').order_by('-attempt_date')


@extend_schema(
    tags=['Student Portal'],
    summary='Détail et correction d\'une tentative',
    description='Retourne le score et la correction détaillée question par question d\'une tentative',
)
class AttemptDetailView(APIView):
    permission_classes = [IsStudent]

    def get(self, request, attempt_id):
        try:
            attempt = Attempt.objects.select_related('quiz').get(id=attempt_id, user=request.user)
        except Attempt.DoesNotExist:
            return Response({'error': 'Tentative introuvable'}, status=status.HTTP_404_NOT_FOUND)

        review = _build_question_review(attempt.quiz, attempt.answers)
        already_passed = attempt.passed or _user_has_passed_quiz(request.user, attempt.quiz)
        total_attempts = Attempt.objects.filter(user=request.user, quiz=attempt.quiz).count()
        remaining_attempts = 0 if already_passed else max(0, attempt.quiz.max_attempts - total_attempts)

        correct_answers_map = {
            item['question_id']: item['correct_option_id']
            for item in review
            if item['correct_option_id']
        }

        return Response({
            'attempt': AttemptResultSerializer(attempt).data,
            'correct_answers': correct_answers_map,
            'question_review': review,
            'remaining_attempts': remaining_attempts,
            'already_passed': already_passed,
        })


# --- Certification Views ---
@extend_schema(
    tags=['Certifications'],
    summary='Lister mes attestations',
    description='Retourne la liste des attestations obtenues par l\'utilisateur connecté',
    responses={200: CertificationSerializer}
)
class CertificationListView(ListAPIView):
    serializer_class = CertificationSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return Certification.objects.filter(user=self.request.user).order_by('-obtained_date')


@extend_schema(
    tags=['Certifications'],
    summary='Vérifier publiquement une attestation',
    description='Endpoint public permettant de vérifier l\'authenticité d\'un certificat via son identifiant',
)
@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def verify_certification(request, certification_id):
    import uuid as _uuid

    raw_id = str(certification_id).strip()
    lookup_ids = [raw_id]
    try:
        parsed_uuid = str(_uuid.UUID(raw_id))
        if parsed_uuid not in lookup_ids:
            lookup_ids.append(parsed_uuid)
    except (ValueError, TypeError):
        pass

    certification = None
    for candidate in lookup_ids:
        certification = (
            Certification.objects
            .select_related('user', 'quiz')
            .filter(id__iexact=candidate)
            .first()
        )
        if certification is not None:
            break

    if certification is None:
        return Response({'valid': False, 'error': 'Attestation introuvable'}, status=status.HTTP_404_NOT_FOUND)

    student_name = f"{certification.user.first_name} {certification.user.last_name}".strip() or 'Étudiant IT HUB'
    latest_attempt = (
        Attempt.objects
        .filter(user=certification.user, quiz=certification.quiz, passed=True)
        .order_by('-attempt_date')
        .first()
    )

    return Response({
        'valid': True,
        'id': str(certification.id),
        'certificate_code': str(certification.id).split('-')[0].upper(),
        'student_name': student_name,
        'quiz_title': certification.quiz.title,
        'category': certification.quiz.category or 'Certification IT HUB',
        'trainer_name': certification.quiz.trainer_name or 'Équipe IT HUB',
        'obtained_date': certification.obtained_date.isoformat(),
        'score': latest_attempt.score if latest_attempt else None,
    })


@extend_schema(
    tags=['Certifications'],
    summary='Télécharger une attestation en PNG',
    description='Télécharge le fichier PNG d\'une attestation spécifique',
    responses={
        200: {'type': 'string', 'format': 'binary', 'description': 'Fichier PNG de l\'attestation'}
    }
)
@api_view(['GET'])
@permission_classes([IsStudent])
def certification_png(request, certification_id):
    try:
        certification = Certification.objects.get(id=certification_id, user=request.user)
        if not certification.png_file or not certification.png_file.storage.exists(certification.png_file.name):
            generate_certification_png(certification)
        if not certification.png_file:
            return Response({'error': 'Fichier PNG non disponible'}, status=status.HTTP_404_NOT_FOUND)
        
        response = HttpResponse(certification.png_file.read(), content_type='image/png')
        response['Content-Disposition'] = f'attachment; filename="certification_{certification.id}.png"'
        return response
    except Certification.DoesNotExist:
        return Response({'error': 'Attestation non trouvée'}, status=status.HTTP_404_NOT_FOUND)


@extend_schema(
    tags=['Certifications'],
    summary='Télécharger une attestation en PDF',
    description='Télécharge le fichier PDF d\'une attestation spécifique',
    responses={
        200: {'type': 'string', 'format': 'binary', 'description': 'Fichier PDF de l\'attestation'}
    }
)
@api_view(['GET'])
@permission_classes([IsStudent])
def certification_pdf(request, certification_id):
    try:
        certification = Certification.objects.get(id=certification_id, user=request.user)
        if not certification.pdf_file or not certification.pdf_file.storage.exists(certification.pdf_file.name):
            generate_certification_pdf(certification)
        if not certification.pdf_file:
            return Response({'error': 'Fichier PDF non disponible'}, status=status.HTTP_404_NOT_FOUND)
        
        response = HttpResponse(certification.pdf_file.read(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="certification_{certification.id}.pdf"'
        return response
    except Certification.DoesNotExist:
        return Response({'error': 'Attestation non trouvée'}, status=status.HTTP_404_NOT_FOUND)


# --- Admin Views ---
@extend_schema(
    tags=['Admin'],
    summary='Données de sécurité',
    description='Récupère les devices et IP pour la page de sécurité admin',
    responses={200: {'type': 'object'}}
)
@api_view(['GET'])
@permission_classes([IsAdmin])
def security_data(request):
    """Récupère les devices et IP pour la page de sécurité admin."""
    devices = Device.objects.all().select_related('user').order_by('-last_login')
    ips = IP.objects.all().select_related('user').order_by('-created_at')
    
    devices_data = []
    for device in devices:
        devices_data.append({
            'id': str(device.id),
            'user': device.user.email if device.user else 'Anonymous',
            'name': device.name,
            'device_type': device.device_type,
            'os': device.os,
            'browser': device.browser,
            'ip_address': device.ip_address,
            'location': device.location,
            'last_login': device.last_login.isoformat() if device.last_login else None,
            'active': device.active,
            'is_primary': device.is_primary,
            'user_agent': device.user_agent
        })
    
    ips_data = []
    for ip in ips:
        ips_data.append({
            'id': str(ip.id),
            'user': ip.user.email if ip.user else 'Anonymous',
            'ip': ip.ip,
            'created_at': ip.created_at.isoformat() if ip.created_at else None,
            'device_id': str(ip.device.id) if ip.device else None
        })
    
    return Response({
        'devices': devices_data,
        'ips': ips_data
    })


@extend_schema(
    tags=['Admin'],
    summary='Révoquer un appareil',
    description='Marque un appareil comme inactif (déconnecté)',
    responses={200: {'type': 'object'}}
)
@api_view(['POST'])
@permission_classes([IsAdmin])
def admin_device_revoke(request, device_id):
    try:
        device = Device.objects.get(id=device_id)
        device.disconnect()
        return Response({
            'id': str(device.id),
            'active': device.active,
            'message': 'Appareil déconnecté avec succès.'
        })
    except Device.DoesNotExist:
        return Response({'error': 'Appareil introuvable'}, status=status.HTTP_404_NOT_FOUND)


@extend_schema(
    tags=['Admin Portal'],
    summary='Statistiques de la plateforme',
    description='Retourne les statistiques globales de la plateforme',
    responses={200: StatsSerializer}
)
@api_view(['GET'])
@permission_classes([IsAdmin])
def admin_stats(request):
    total_users = User.objects.filter(role='student').count()
    total_quizzes = Quiz.objects.count()
    active_quizzes = Quiz.objects.filter(is_active=True, expiration_date__gt=timezone.now()).count()
    total_attempts = Attempt.objects.count()
    total_certifications = Certification.objects.count()
    
    success_rate = 0
    if total_attempts > 0:
        passed_attempts = Attempt.objects.filter(passed=True).count()
        success_rate = round((passed_attempts / total_attempts) * 100, 2)
    
    from datetime import timedelta
    thirty_days_ago = timezone.now() - timedelta(days=30)
    
    users_last_30_days = User.objects.filter(role='student', created_at__gte=thirty_days_ago).count()
    quizzes_last_30_days = Quiz.objects.filter(created_at__gte=thirty_days_ago).count()
    attempts_last_30_days = Attempt.objects.filter(attempt_date__gte=thirty_days_ago).count()
    certifications_last_30_days = Certification.objects.filter(obtained_date__gte=thirty_days_ago).count()
    
    users_growth = round((users_last_30_days / total_users) * 100, 1) if total_users > 0 else 0
    quizzes_growth = round((quizzes_last_30_days / total_quizzes) * 100, 1) if total_quizzes > 0 else 0
    attempts_growth = round((attempts_last_30_days / total_attempts) * 100, 1) if total_attempts > 0 else 0
    certifications_growth = round((certifications_last_30_days / total_certifications) * 100, 1) if total_certifications > 0 else 0

    quizzes_qs = (
        Quiz.objects.annotate(
            total_attempts_count=Count('attempts', distinct=True),
            passed_attempts_count=Count('attempts', filter=Q(attempts__passed=True), distinct=True),
            certs_count=Count('certifications', distinct=True),
            avg_rating=Avg('feedbacks__rating'),
            reviews_count=Count('feedbacks', distinct=True),
        )
        .order_by('-total_attempts_count', '-created_at')[:6]
    )
    quiz_performance = []
    for q in quizzes_qs:
        rate = round((q.passed_attempts_count / q.total_attempts_count) * 100, 1) if q.total_attempts_count > 0 else 0.0
        quiz_performance.append({
            'id': str(q.id),
            'title': q.title,
            'category': q.category or 'Général',
            'attempts_count': q.total_attempts_count,
            'passed_count': q.passed_attempts_count,
            'certifications_count': q.certs_count,
            'pass_rate': rate,
            'is_active': q.is_active,
            'average_rating': round(float(q.avg_rating), 1) if q.avg_rating is not None else None,
            'reviews_count': q.reviews_count,
        })

    # 14-day daily trend series for charts
    now = timezone.now()
    daily_activity = []
    for offset in range(13, -1, -1):
        day_dt = now - timedelta(days=offset)
        day_date = day_dt.date()
        day_attempts_qs = Attempt.objects.filter(attempt_date__date=day_date)
        day_attempts = day_attempts_qs.count()
        day_passed = day_attempts_qs.filter(passed=True).count()
        day_certs = Certification.objects.filter(obtained_date__date=day_date).count()
        daily_activity.append({
            'date': day_date.isoformat(),
            'label': day_dt.strftime('%d/%m'),
            'attempts': day_attempts,
            'passed': day_passed,
            'certifications': day_certs,
        })

    # Feedback & Rating summary
    feedback_agg = QuizFeedback.objects.aggregate(avg=Avg('rating'), total=Count('id'))
    rating_distribution = {
        str(star): QuizFeedback.objects.filter(rating=star).count()
        for star in range(5, 0, -1)
    }
    feedback_summary = {
        'average_rating': round(float(feedback_agg['avg']), 2) if feedback_agg['avg'] is not None else 0.0,
        'total_reviews': feedback_agg['total'] or 0,
        'distribution': rating_distribution,
    }

    # Top Countries breakdown
    countries_qs = (
        User.objects.filter(role='student')
        .exclude(Q(country__isnull=True) | Q(country=''))
        .values('country', 'country_code')
        .annotate(
            members_count=Count('id', distinct=True),
            total_points=Sum('points'),
            certifications_count=Count('certifications', distinct=True),
        )
        .order_by('-total_points', '-members_count')[:6]
    )
    top_countries = [
        {
            'country': row['country'],
            'country_code': row['country_code'] or '',
            'members_count': row['members_count'],
            'total_points': row['total_points'] or 0,
            'certifications_count': row['certifications_count'],
        }
        for row in countries_qs
    ]

    ensure_default_badges()
    badges_summary = {
        'total_badges': Badge.objects.count(),
        'active_badges': Badge.objects.filter(is_active=True).count(),
        'total_unlocks': UserBadge.objects.count(),
    }
    active_polls_count = ThemePoll.objects.filter(is_active=True, expiration_date__gt=now).count()

    data = {
        'total_users': total_users,
        'total_quizzes': total_quizzes,
        'active_quizzes': active_quizzes,
        'total_attempts': total_attempts,
        'total_certifications': total_certifications,
        'success_rate': success_rate,
        'users_growth': users_growth,
        'quizzes_growth': quizzes_growth,
        'attempts_growth': attempts_growth,
        'certifications_growth': certifications_growth,
        'quiz_performance': quiz_performance,
        'daily_activity': daily_activity,
        'feedback_summary': feedback_summary,
        'top_countries': top_countries,
        'badges_summary': badges_summary,
        'active_polls_count': active_polls_count,
    }

    serializer = StatsSerializer(data)
    return Response(serializer.data)


@extend_schema(
    tags=['Admin Portal'],
    summary='Activité récente',
    description='Retourne les dernières activités de la plateforme (certifications, quiz créés, utilisateurs inscrits)',
    responses={200: CertificationSerializer}
)
@api_view(['GET'])
@permission_classes([IsAdmin])
def recent_activity(request):
    try:
        page = max(1, int(request.GET.get('page', 1)))
    except (ValueError, TypeError):
        page = 1
    try:
        page_size = max(1, min(100, int(request.GET.get('page_size', 10))))
    except (ValueError, TypeError):
        page_size = 10
    activity_type = request.GET.get('type', 'all').strip()

    activity_data = []

    if activity_type in ('all', '', 'certification'):
        recent_certifications = Certification.objects.select_related(
            'user', 'quiz'
        ).order_by('-obtained_date')

        for cert in recent_certifications:
            latest_attempt = Attempt.objects.filter(
                user=cert.user,
                quiz=cert.quiz
            ).order_by('-attempt_date').first()

            activity_data.append({
                'id': cert.id,
                'type': 'certification',
                'user_id': cert.user.id,
                'user_name': f"{cert.user.first_name} {cert.user.last_name}",
                'user_email': cert.user.email,
                'quiz_title': cert.quiz.title,
                'obtained_date': cert.obtained_date,
                'score': latest_attempt.score if latest_attempt else 0,
                'time_ago': calculate_time_ago(cert.obtained_date)
            })

    if activity_type in ('all', '', 'quiz_created'):
        recent_quizzes = Quiz.objects.order_by('-created_at')
        for quiz in recent_quizzes:
            activity_data.append({
                'id': quiz.id,
                'type': 'quiz_created',
                'quiz_title': quiz.title,
                'quiz_category': quiz.category,
                'created_at': quiz.created_at,
                'time_ago': calculate_time_ago(quiz.created_at)
            })

    if activity_type in ('all', '', 'user_registered'):
        recent_users = User.objects.filter(role='student').order_by('-created_at')
        for user in recent_users:
            activity_data.append({
                'id': user.id,
                'type': 'user_registered',
                'user_name': f"{user.first_name} {user.last_name}",
                'user_email': user.email,
                'created_at': user.created_at,
                'time_ago': calculate_time_ago(user.created_at)
            })

    if activity_type in ('all', '', 'quiz_attempt'):
        recent_attempts = Attempt.objects.select_related(
            'user', 'quiz'
        ).order_by('-attempt_date')
        for attempt in recent_attempts:
            activity_data.append({
                'id': attempt.id,
                'type': 'quiz_attempt',
                'user_name': f"{attempt.user.first_name} {attempt.user.last_name}",
                'user_email': attempt.user.email,
                'quiz_title': attempt.quiz.title,
                'score': attempt.score,
                'passed': attempt.passed,
                'attempt_date': attempt.attempt_date,
                'time_ago': calculate_time_ago(attempt.attempt_date)
            })

    if activity_type in ('all', '', 'password_reset'):
        recent_password_resets = User.objects.filter(
            reset_password_code_created_at__isnull=False
        ).order_by('-reset_password_code_created_at')
        for user in recent_password_resets:
            activity_data.append({
                'id': user.id,
                'type': 'password_reset',
                'user_name': f"{user.first_name} {user.last_name}",
                'user_email': user.email,
                'created_at': user.reset_password_code_created_at,
                'time_ago': calculate_time_ago(user.reset_password_code_created_at)
            })

    if activity_type in ('all', '', 'email_verified'):
        recent_verifications = User.objects.filter(
            verification_code_created_at__isnull=False,
            is_verified=True
        ).order_by('-verification_code_created_at')
        for user in recent_verifications:
            activity_data.append({
                'id': user.id,
                'type': 'email_verified',
                'user_name': f"{user.first_name} {user.last_name}",
                'user_email': user.email,
                'created_at': user.verification_code_created_at,
                'time_ago': calculate_time_ago(user.verification_code_created_at)
            })

    activity_data.sort(key=lambda x: x.get('obtained_date') or x.get('created_at') or x.get('attempt_date'), reverse=True)

    total_items = len(activity_data)
    total_pages = max(1, (total_items + page_size - 1) // page_size)
    if page > total_pages:
        page = total_pages
    start_index = (page - 1) * page_size
    end_index = start_index + page_size
    paginated_data = activity_data[start_index:end_index]

    return Response({
        'results': paginated_data,
        'total': total_items,
        'page': page,
        'page_size': page_size,
        'total_pages': total_pages
    })


def calculate_time_ago(date):
    """Calculate human-readable time ago string"""
    now = timezone.now()
    diff = now - date
    
    if diff < timedelta(minutes=1):
        return "À l'instant"
    elif diff < timedelta(hours=1):
        minutes = int(diff.total_seconds() / 60)
        return f"Il y a {minutes}m"
    elif diff < timedelta(days=1):
        hours = int(diff.total_seconds() / 3600)
        return f"Il y a {hours}h"
    elif diff < timedelta(days=7):
        days = diff.days
        return f"Il y a {days}j"
    else:
        weeks = diff.days // 7
        return f"Il y a {weeks} sem."


class StandardAdminPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 500


@extend_schema(
    tags=['Admin Portal'],
    summary='Lister les utilisateurs',
    description='Retourne la liste des utilisateurs de la plateforme avec filtres optionnels',
    responses={200: UserListSerializer}
)
class UserListView(ListAPIView):
    serializer_class = UserListSerializer
    permission_classes = [IsAdmin]
    pagination_class = StandardAdminPagination

    def get_queryset(self):
        queryset = User.objects.annotate(
            cert_total=Count('certifications', distinct=True)
        ).order_by('-created_at')

        role = self.request.query_params.get('role', '').strip()
        if role in ('student', 'admin'):
            queryset = queryset.filter(role=role)

        certified = self.request.query_params.get('certified', '').strip()
        if certified == 'yes':
            queryset = queryset.filter(cert_total__gt=0)
        elif certified == 'no':
            queryset = queryset.filter(cert_total=0)

        search = self.request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search) |
                Q(email__icontains=search)
            )
        return queryset


@extend_schema(
    tags=['Admin Portal'],
    summary='Créer un utilisateur',
    description='Crée un nouvel utilisateur étudiant',
    request=UserRegistrationSerializer,
    responses={201: UserListSerializer}
)
class UserCreateView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response(UserListSerializer(user, context={'request': request}).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@extend_schema(
    tags=['Admin Portal'],
    summary='Mettre à jour un utilisateur',
    description='Met à jour les informations d\'un utilisateur',
    request=UserUpdateSerializer,
    responses={200: UserListSerializer}
)
class UserUpdateView(APIView):
    permission_classes = [IsAdmin]

    def patch(self, request, user_id):
        try:
            user = User.objects.get(id=user_id)
            serializer = UserUpdateSerializer(user, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(UserListSerializer(user, context={'request': request}).data)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except User.DoesNotExist:
            return Response({'error': 'Utilisateur non trouvé'}, status=status.HTTP_404_NOT_FOUND)


@extend_schema(
    tags=['Admin Portal'],
    summary='Supprimer un utilisateur',
    description='Supprime un utilisateur de la plateforme',
    responses={204: {'description': 'Utilisateur supprimé avec succès'}}
)
class UserDeleteView(APIView):
    permission_classes = [IsAdmin]

    def delete(self, request, user_id):
        try:
            user = User.objects.get(id=user_id)
            user.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except User.DoesNotExist:
            return Response({'error': 'Utilisateur non trouvé'}, status=status.HTTP_404_NOT_FOUND)


@extend_schema(
    tags=['Admin Portal'],
    summary='Lister les quiz (admin)',
    description='Retourne la liste de tous les quiz avec leurs statistiques',
    responses={200: QuizAdminSerializer}
)
class QuizAdminListView(ListAPIView):
    serializer_class = QuizAdminSerializer
    permission_classes = [IsAdmin]

    def get_queryset(self):
        return Quiz.objects.all().order_by('-created_at')


@extend_schema(
    tags=['Admin Portal'],
    summary='Créer un quiz',
    description='Crée un nouveau quiz avec ses questions et options',
    request=QuizCreateSerializer,
    responses={201: QuizAdminSerializer}
)
class QuizAdminCreateView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request):
        serializer = QuizCreateSerializer(data=request.data)
        if serializer.is_valid():
            quiz = serializer.save()
            return Response(QuizAdminSerializer(quiz).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@extend_schema(
    tags=['Admin Portal'],
    summary='Gérer un quiz',
    description='Récupère, modifie ou supprime un quiz spécifique',
    responses={
        200: QuizAdminSerializer,
        204: {'description': 'Quiz supprimé avec succès'}
    }
)
class QuizAdminDetailView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request, quiz_id):
        try:
            quiz = Quiz.objects.get(id=quiz_id)
            serializer = QuizAdminSerializer(quiz)
            return Response(serializer.data)
        except Quiz.DoesNotExist:
            return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)

    def put(self, request, quiz_id):
        try:
            quiz = Quiz.objects.get(id=quiz_id)
            serializer = QuizAdminUpdateSerializer(quiz, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(QuizAdminSerializer(quiz).data)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except Quiz.DoesNotExist:
            return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)

    def delete(self, request, quiz_id):
        try:
            quiz = Quiz.objects.get(id=quiz_id)
            quiz.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except Quiz.DoesNotExist:
            return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)


@extend_schema(
    tags=['Admin Portal'],
    summary='Activer ou désactiver un quiz',
    description='Bascule le statut actif/inactif d\'un quiz',
    responses={200: QuizAdminSerializer}
)
@api_view(['PATCH'])
@permission_classes([IsAdmin])
def admin_quiz_toggle(request, quiz_id):
    try:
        quiz = Quiz.objects.get(id=quiz_id)
    except Quiz.DoesNotExist:
        return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)

    quiz.is_active = not quiz.is_active
    quiz.save(update_fields=['is_active', 'updated_at'])
    return Response(QuizAdminSerializer(quiz).data)


@extend_schema(
    tags=['Admin Portal'],
    summary='Dupliquer un quiz',
    description='Crée une copie d\'un quiz existant avec ses questions et options',
    responses={201: QuizAdminSerializer}
)
@api_view(['POST'])
@permission_classes([IsAdmin])
def admin_quiz_duplicate(request, quiz_id):
    try:
        source_quiz = Quiz.objects.prefetch_related('questions__options').get(id=quiz_id)
    except Quiz.DoesNotExist:
        return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)

    with transaction.atomic():
        copy_title = f"{source_quiz.title} (Copie)"
        if len(copy_title) > 200:
            copy_title = copy_title[:200]

        cloned_quiz = Quiz.objects.create(
            title=copy_title,
            description=source_quiz.description,
            category=source_quiz.category,
            difficulty=source_quiz.difficulty,
            trainer_name=source_quiz.trainer_name,
            timer_minutes=source_quiz.timer_minutes,
            min_score_percentage=source_quiz.min_score_percentage,
            max_attempts=source_quiz.max_attempts,
            validity_hours=source_quiz.validity_hours,
            expiration_date=timezone.now() + timedelta(hours=source_quiz.validity_hours),
            is_active=False,
        )

        for question in source_quiz.questions.all().order_by('order'):
            cloned_question = Question.objects.create(
                quiz=cloned_quiz,
                text=question.text,
                order=question.order,
            )
            for option in question.options.all():
                Option.objects.create(
                    question=cloned_question,
                    text=option.text,
                    is_correct=option.is_correct,
                )

    return Response(QuizAdminSerializer(cloned_quiz).data, status=status.HTTP_201_CREATED)


@extend_schema(
    tags=['Admin Portal'],
    summary='Résultats et tentatives d\'un quiz',
    description='Retourne toutes les tentatives des étudiants pour un quiz donné',
    responses={200: {'type': 'object'}}
)
@api_view(['GET'])
@permission_classes([IsAdmin])
def admin_quiz_results(request, quiz_id):
    try:
        quiz = Quiz.objects.get(id=quiz_id)
    except Quiz.DoesNotExist:
        return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)

    attempts = Attempt.objects.filter(quiz=quiz).select_related('user').order_by('-attempt_date')
    certified_user_ids = set(
        Certification.objects.filter(quiz=quiz).values_list('user_id', flat=True)
    )

    total_attempts = attempts.count()
    passed_attempts = attempts.filter(passed=True).count()
    pass_rate = round((passed_attempts / total_attempts) * 100, 1) if total_attempts > 0 else 0.0

    attempts_data = []
    for attempt in attempts:
        student_name = f"{attempt.user.first_name} {attempt.user.last_name}".strip() or attempt.user.email
        attempts_data.append({
            'id': str(attempt.id),
            'user_id': str(attempt.user.id),
            'student_name': student_name,
            'student_email': attempt.user.email,
            'score': attempt.score,
            'passed': attempt.passed,
            'attempt_date': attempt.attempt_date.isoformat(),
            'certified': attempt.user_id in certified_user_ids,
        })

    feedbacks_qs = QuizFeedback.objects.filter(quiz=quiz).select_related('user').order_by('-updated_at')
    feedback_agg = feedbacks_qs.aggregate(avg=Avg('rating'), total=Count('id'))

    return Response({
        'quiz': {
            'id': str(quiz.id),
            'title': quiz.title,
            'category': quiz.category,
            'min_score_percentage': quiz.min_score_percentage,
            'max_attempts': quiz.max_attempts,
            'total_attempts': total_attempts,
            'passed_attempts': passed_attempts,
            'pass_rate': pass_rate,
            'certifications_count': len(certified_user_ids),
            'average_rating': round(float(feedback_agg['avg']), 2) if feedback_agg['avg'] is not None else None,
            'reviews_count': feedback_agg['total'] or 0,
        },
        'attempts': attempts_data,
        'feedbacks': QuizFeedbackSerializer(feedbacks_qs, many=True).data,
    })


@extend_schema(
    tags=['Admin Portal'],
    summary='Paramètres globaux de la plateforme',
    description='Lit ou met à jour les paramètres globaux de la plateforme',
    request=PlatformSettingsSerializer,
    responses={200: PlatformSettingsSerializer}
)
class AdminSettingsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        settings_obj = PlatformSettings.get_solo()
        return Response(PlatformSettingsSerializer(settings_obj).data)

    def patch(self, request):
        settings_obj = PlatformSettings.get_solo()
        serializer = PlatformSettingsSerializer(settings_obj, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# --- Community: Points, Badges, Leaderboards, Quiz Feedback & Theme Voting ---
def _serialize_leaderboard_user(user_obj, rank: int, request):
    unlocked_list = [
        {
            'id': str(ub.badge.id),
            'name': ub.badge.name,
            'icon': ub.badge.icon,
            'color': ub.badge.color,
        }
        for ub in user_obj.user_badges.select_related('badge').order_by('-unlocked_at')[:6]
    ]
    return {
        'rank': rank,
        'id': str(user_obj.id),
        'name': f"{user_obj.first_name} {user_obj.last_name}".strip() or user_obj.email,
        'country': user_obj.country or 'Non renseigné',
        'country_code': user_obj.country_code or '',
        'profile_image_url': _build_media_url(user_obj.profile_image, request),
        'points': int(user_obj.points or 0),
        'certifications_count': getattr(user_obj, 'cert_count', user_obj.certifications.count()),
        'badges_count': getattr(user_obj, 'badge_count', user_obj.user_badges.count()),
        'badges': unlocked_list,
    }


@api_view(['GET'])
@permission_classes([IsStudentOrAdmin])
def leaderboard_view(request):
    ensure_default_badges()
    ensure_user_points_synced(request.user)
    sync_all_students_retroactive_rewards(only_missing=True)
    evaluate_and_unlock_badges(request.user)
    request.user.refresh_from_db()
    selected_country = (request.query_params.get('country') or '').strip()

    students_qs = (
        User.objects.filter(role='student', is_active=True)
        .annotate(
            cert_count=Count('certifications', distinct=True),
            badge_count=Count('user_badges', distinct=True),
        )
        .prefetch_related('user_badges__badge')
        .order_by('-points', '-cert_count', 'created_at')
    )

    all_students = list(students_qs)
    global_top = [
        _serialize_leaderboard_user(u, idx, request)
        for idx, u in enumerate(all_students[:50], 1)
    ]

    # Country breakdown stats for chart & selector
    country_map = {}
    for u in all_students:
        country_name = (u.country or '').strip()
        if not country_name:
            continue
        entry = country_map.setdefault(
            country_name,
            {
                'country': country_name,
                'country_code': u.country_code or '',
                'members_count': 0,
                'total_points': 0,
                'certifications_count': 0,
            },
        )
        entry['members_count'] += 1
        entry['total_points'] += int(u.points or 0)
        entry['certifications_count'] += getattr(u, 'cert_count', 0)

    countries_summary = sorted(
        [
            {
                **item,
                'average_points': round(item['total_points'] / item['members_count'], 1)
                if item['members_count']
                else 0.0,
            }
            for item in country_map.values()
        ],
        key=lambda x: (-x['total_points'], -x['members_count'], x['country']),
    )

    effective_country = selected_country or (request.user.country or '').strip()
    if not effective_country and countries_summary:
        effective_country = countries_summary[0]['country']

    country_students = [
        u for u in all_students
        if effective_country and (u.country or '').strip().lower() == effective_country.lower()
    ]
    country_top = [
        _serialize_leaderboard_user(u, idx, request)
        for idx, u in enumerate(country_students[:50], 1)
    ]

    # User's own position & badges progress
    global_rank = next(
        (idx for idx, u in enumerate(all_students, 1) if str(u.id) == str(request.user.id)),
        None,
    )
    user_country = (request.user.country or '').strip()
    country_rank = None
    if user_country:
        same_country = [
            u for u in all_students
            if (u.country or '').strip().lower() == user_country.lower()
        ]
        country_rank = next(
            (idx for idx, u in enumerate(same_country, 1) if str(u.id) == str(request.user.id)),
            None,
        )

    metrics = compute_user_metrics(request.user)
    unlocked_map = {
        str(ub.badge_id): ub.unlocked_at.isoformat()
        for ub in UserBadge.objects.filter(user=request.user)
    }

    badges_progress = []
    for b in Badge.objects.filter(is_active=True).order_by('threshold_value', 'created_at'):
        current_val = metrics.get(b.criteria_type, 0)
        unlocked_at = unlocked_map.get(str(b.id))
        progress_pct = 100 if unlocked_at else min(100, int((current_val / max(1, b.threshold_value)) * 100))
        badges_progress.append({
            'id': str(b.id),
            'name': b.name,
            'description': b.description,
            'icon': b.icon,
            'color': b.color,
            'criteria_type': b.criteria_type,
            'threshold_value': b.threshold_value,
            'points_reward': b.points_reward,
            'unlocked': unlocked_at is not None,
            'unlocked_at': unlocked_at,
            'current_value': current_val,
            'progress_percentage': progress_pct,
        })

    recent_transactions = [
        {
            'id': str(t.id),
            'points': t.points,
            'reason': t.reason,
            'category': t.category,
            'created_at': t.created_at.isoformat(),
        }
        for t in PointTransaction.objects.filter(user=request.user).order_by('-created_at')[:15]
    ]

    return Response({
        'global_leaderboard': global_top,
        'country_leaderboard': country_top,
        'selected_country': effective_country,
        'countries': countries_summary,
        'badges': badges_progress,
        'me': {
            'id': str(request.user.id),
            'name': f"{request.user.first_name} {request.user.last_name}".strip() or request.user.email,
            'country': user_country,
            'points': int(request.user.points or 0),
            'global_rank': global_rank,
            'country_rank': country_rank,
            'total_students': len(all_students),
            'unlocked_badges_count': len(unlocked_map),
            'total_badges_count': len(badges_progress),
            'metrics': metrics,
            'recent_transactions': recent_transactions,
        },
    })


@api_view(['GET'])
@permission_classes([IsStudentOrAdmin])
def student_badges_view(request):
    ensure_default_badges()
    ensure_user_points_synced(request.user)
    evaluate_and_unlock_badges(request.user)
    request.user.refresh_from_db()
    metrics = compute_user_metrics(request.user)
    unlocked_map = {
        str(ub.badge_id): ub.unlocked_at.isoformat()
        for ub in UserBadge.objects.filter(user=request.user)
    }
    badges = []
    for b in Badge.objects.filter(is_active=True).order_by('threshold_value', 'created_at'):
        current_val = metrics.get(b.criteria_type, 0)
        unlocked_at = unlocked_map.get(str(b.id))
        progress_pct = 100 if unlocked_at else min(100, int((current_val / max(1, b.threshold_value)) * 100))
        badges.append({
            'id': str(b.id),
            'name': b.name,
            'description': b.description,
            'icon': b.icon,
            'color': b.color,
            'criteria_type': b.criteria_type,
            'threshold_value': b.threshold_value,
            'points_reward': b.points_reward,
            'unlocked': unlocked_at is not None,
            'unlocked_at': unlocked_at,
            'current_value': current_val,
            'progress_percentage': progress_pct,
        })
    return Response({
        'points': int(request.user.points or 0),
        'badges': badges,
    })


class QuizFeedbackView(APIView):
    permission_classes = [IsStudent]

    def get(self, request, id):
        try:
            quiz = Quiz.objects.get(id=id)
        except Quiz.DoesNotExist:
            return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)

        feedback_qs = QuizFeedback.objects.filter(quiz=quiz)
        agg = feedback_qs.aggregate(avg=Avg('rating'), total=Count('id'))
        my_feedback = feedback_qs.filter(user=request.user).first()
        return Response({
            'quiz_id': str(quiz.id),
            'average_rating': round(float(agg['avg']), 2) if agg['avg'] is not None else 0.0,
            'total_reviews': agg['total'] or 0,
            'my_feedback': QuizFeedbackSerializer(my_feedback).data if my_feedback else None,
        })

    def post(self, request, id):
        try:
            quiz = Quiz.objects.get(id=id)
        except Quiz.DoesNotExist:
            return Response({'error': 'Quiz non trouvé'}, status=status.HTTP_404_NOT_FOUND)

        raw_rating = request.data.get('rating')
        try:
            rating = int(raw_rating)
        except (TypeError, ValueError):
            return Response({'error': 'Veuillez sélectionner une note entre 1 et 5 étoiles.'}, status=status.HTTP_400_BAD_REQUEST)

        if rating < 1 or rating > 5:
            return Response({'error': 'La note doit être comprise entre 1 et 5.'}, status=status.HTTP_400_BAD_REQUEST)

        comment = str(request.data.get('comment') or '').strip()
        latest_attempt = Attempt.objects.filter(user=request.user, quiz=quiz).order_by('-attempt_date').first()

        feedback_obj, created = QuizFeedback.objects.update_or_create(
            user=request.user,
            quiz=quiz,
            defaults={
                'attempt': latest_attempt,
                'rating': rating,
                'comment': comment,
            },
        )

        points_earned = 0
        if created:
            points_earned = award_points(
                request.user,
                15,
                f"Avis partagé sur le quiz : {quiz.title}",
                'feedback',
                str(quiz.id),
            )
        unlocked_badges = evaluate_and_unlock_badges(request.user)
        points_earned += sum(b.points_reward for b in unlocked_badges)

        agg = QuizFeedback.objects.filter(quiz=quiz).aggregate(avg=Avg('rating'), total=Count('id'))
        request.user.refresh_from_db(fields=['points'])
        return Response({
            'feedback': QuizFeedbackSerializer(feedback_obj).data,
            'average_rating': round(float(agg['avg']), 2) if agg['avg'] is not None else 0.0,
            'total_reviews': agg['total'] or 0,
            'points_earned': points_earned,
            'total_points': int(request.user.points or 0),
            'newly_unlocked_badges': [
                {
                    'id': str(b.id),
                    'name': b.name,
                    'description': b.description,
                    'icon': b.icon,
                    'color': b.color,
                    'points_reward': b.points_reward,
                }
                for b in unlocked_badges
            ],
        }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsStudentOrAdmin])
def theme_polls_view(request):
    polls = ThemePoll.objects.filter(is_active=True).prefetch_related('options', 'votes').order_by('-created_at')
    valid_polls = [p for p in polls if p.options.count() >= 2]
    serializer = ThemePollSerializer(valid_polls, many=True, context={'request': request})
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsStudent])
def theme_poll_vote(request, poll_id):
    try:
        poll = ThemePoll.objects.prefetch_related('options').get(id=poll_id)
    except ThemePoll.DoesNotExist:
        return Response({'error': 'Sondage introuvable'}, status=status.HTTP_404_NOT_FOUND)

    if not poll.is_active:
        return Response({'error': 'Ce vote n\'est plus actif.'}, status=status.HTTP_400_BAD_REQUEST)
    if poll.is_expired:
        return Response({'error': 'La date limite de ce vote est dépassée.'}, status=status.HTTP_400_BAD_REQUEST)
    if poll.options.count() < 2:
        return Response({'error': 'Ce vote doit proposer au moins 2 thèmes.'}, status=status.HTTP_400_BAD_REQUEST)

    option_id = request.data.get('option_id')
    if not option_id:
        return Response({'error': 'Veuillez sélectionner un thème.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        option = ThemeOption.objects.get(id=option_id, poll=poll)
    except ThemeOption.DoesNotExist:
        return Response({'error': 'Thème invalide pour ce vote.'}, status=status.HTTP_400_BAD_REQUEST)

    _, created = ThemeVote.objects.update_or_create(
        poll=poll,
        user=request.user,
        defaults={'option': option},
    )

    points_earned = 0
    if created:
        points_earned = award_points(
            request.user,
            10,
            f"Vote de thème : {poll.title}",
            'theme_vote',
            str(poll.id),
        )
    unlocked_badges = evaluate_and_unlock_badges(request.user)
    points_earned += sum(b.points_reward for b in unlocked_badges)

    request.user.refresh_from_db(fields=['points'])
    poll.refresh_from_db()
    return Response({
        'poll': ThemePollSerializer(poll, context={'request': request}).data,
        'points_earned': points_earned,
        'total_points': int(request.user.points or 0),
        'newly_unlocked_badges': [
            {
                'id': str(b.id),
                'name': b.name,
                'description': b.description,
                'icon': b.icon,
                'color': b.color,
                'points_reward': b.points_reward,
            }
            for b in unlocked_badges
        ],
    })


# --- Admin Badges CRUD ---
class AdminBadgeListCreateView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        ensure_default_badges()
        badges = Badge.objects.annotate(unlocked_total=Count('unlocked_by', distinct=True)).order_by('threshold_value', '-created_at')
        return Response(BadgeSerializer(badges, many=True).data)

    def post(self, request):
        ensure_default_badges()
        serializer = BadgeSerializer(data=request.data)
        if serializer.is_valid():
            badge = serializer.save()
            return Response(BadgeSerializer(badge).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminBadgeDetailView(APIView):
    permission_classes = [IsAdmin]

    def patch(self, request, badge_id):
        try:
            badge = Badge.objects.get(id=badge_id)
        except Badge.DoesNotExist:
            return Response({'error': 'Badge introuvable'}, status=status.HTTP_404_NOT_FOUND)

        serializer = BadgeSerializer(badge, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, badge_id):
        try:
            badge = Badge.objects.get(id=badge_id)
        except Badge.DoesNotExist:
            return Response({'error': 'Badge introuvable'}, status=status.HTTP_404_NOT_FOUND)
        badge.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([IsAdmin])
def admin_sync_points_and_badges(request):
    summary = sync_all_students_retroactive_rewards(only_missing=False)
    return Response({
        'message': (
            f"Synchronisation terminée : {summary['points_added']} pts attribués "
            f"sur {summary['students_updated']} compte(s) étudiant(s)."
        ),
        **summary,
    })


# --- Admin Theme Polls CRUD ---
class AdminThemePollListCreateView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        polls = ThemePoll.objects.prefetch_related('options', 'votes').order_by('-created_at')
        return Response(ThemePollSerializer(polls, many=True, context={'request': request}).data)

    def post(self, request):
        serializer = ThemePollCreateUpdateSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            poll = serializer.save()
            return Response(ThemePollSerializer(poll, context={'request': request}).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminThemePollDetailView(APIView):
    permission_classes = [IsAdmin]

    def patch(self, request, poll_id):
        try:
            poll = ThemePoll.objects.get(id=poll_id)
        except ThemePoll.DoesNotExist:
            return Response({'error': 'Sondage introuvable'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ThemePollCreateUpdateSerializer(poll, data=request.data, partial=True, context={'request': request})
        if serializer.is_valid():
            poll = serializer.save()
            return Response(ThemePollSerializer(poll, context={'request': request}).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, poll_id):
        try:
            poll = ThemePoll.objects.get(id=poll_id)
        except ThemePoll.DoesNotExist:
            return Response({'error': 'Sondage introuvable'}, status=status.HTTP_404_NOT_FOUND)
        poll.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET'])
@permission_classes([IsAdmin])
def admin_feedback_list(request):
    quiz_id = (request.query_params.get('quiz_id') or '').strip()
    feedback_qs = QuizFeedback.objects.select_related('user', 'quiz').order_by('-updated_at')
    if quiz_id:
        feedback_qs = feedback_qs.filter(quiz_id=quiz_id)

    agg = QuizFeedback.objects.aggregate(avg=Avg('rating'), total=Count('id'))
    distribution = {
        str(star): QuizFeedback.objects.filter(rating=star).count()
        for star in range(5, 0, -1)
    }

    per_quiz_qs = (
        Quiz.objects.annotate(
            avg_rating=Avg('feedbacks__rating'),
            reviews_count=Count('feedbacks', distinct=True),
        )
        .filter(reviews_count__gt=0)
        .order_by('-avg_rating', '-reviews_count')
    )
    per_quiz = [
        {
            'quiz_id': str(q.id),
            'quiz_title': q.title,
            'average_rating': round(float(q.avg_rating), 2) if q.avg_rating is not None else 0.0,
            'reviews_count': q.reviews_count,
        }
        for q in per_quiz_qs
    ]

    return Response({
        'summary': {
            'average_rating': round(float(agg['avg']), 2) if agg['avg'] is not None else 0.0,
            'total_reviews': agg['total'] or 0,
            'distribution': distribution,
        },
        'per_quiz': per_quiz,
        'results': QuizFeedbackSerializer(feedback_qs[:100], many=True).data,
    })