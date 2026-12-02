from rest_framework import serializers
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from .models import (
    User,
    Quiz,
    Question,
    Option,
    Attempt,
    Certification,
    PlatformSettings,
    Badge,
    UserBadge,
    QuizFeedback,
    ThemePoll,
    ThemeOption,
)


def _build_media_url(file_field, request):
    if not file_field:
        return None
    raw_url = file_field.url
    if request:
        abs_url = request.build_absolute_uri(raw_url)
        host = (request.get_host() or '').split(':')[0].lower()
        if abs_url.startswith('http://') and host not in ('localhost', '127.0.0.1'):
            abs_url = 'https://' + abs_url[len('http://'):]
        return abs_url
    return raw_url


# --- User Serializers ---
class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ('email', 'first_name', 'last_name', 'phone_number', 'country', 'country_code', 'password', 'password_confirm', 'role')

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError("Les mots de passe ne correspondent pas.")
        if 'country' in attrs and isinstance(attrs['country'], str):
            attrs['country'] = attrs['country'].strip() or None
        if 'country_code' in attrs and isinstance(attrs['country_code'], str):
            attrs['country_code'] = attrs['country_code'].strip().upper()[:5] or None
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        validated_data['country_confirmed'] = False
        user = User.objects.create_user(**validated_data)
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('email', 'first_name', 'last_name', 'phone_number', 'country', 'country_code', 'country_confirmed', 'role', 'is_verified', 'is_active')


class UserLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField()

    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')

        if email and password:
            user = authenticate(username=email, password=password)
            if not user:
                raise serializers.ValidationError('Identifiants invalides.')
            if not user.is_active:
                raise serializers.ValidationError('Ce compte est désactivé.')
            attrs['user'] = user
        return attrs


class UserProfileSerializer(serializers.ModelSerializer):
    profile_image_url = serializers.SerializerMethodField()
    badges_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'first_name',
            'last_name',
            'profile_image',
            'profile_image_url',
            'phone_number',
            'country',
            'country_code',
            'country_confirmed',
            'role',
            'points',
            'badges_count',
            'created_at',
        )
        read_only_fields = ('id', 'email', 'role', 'points', 'badges_count', 'created_at')

    def validate(self, attrs):
        if 'country' in attrs and isinstance(attrs['country'], str):
            attrs['country'] = attrs['country'].strip() or None
        if 'country_code' in attrs and isinstance(attrs['country_code'], str):
            attrs['country_code'] = attrs['country_code'].strip().upper()[:5] or None
        return attrs

    def get_profile_image_url(self, obj):
        return _build_media_url(obj.profile_image, self.context.get('request'))

    def get_badges_count(self, obj):
        return obj.user_badges.count()

    def validate_profile_image(self, image):
        if not image:
            return image
        max_bytes = 2 * 1024 * 1024
        if image.size > max_bytes:
            raise serializers.ValidationError("L'image de profil ne doit pas dépasser 2 Mo.")
        content_type = getattr(image, 'content_type', '') or ''
        allowed_types = {'image/jpeg', 'image/jpg', 'image/png', 'image/webp'}
        if content_type and content_type.lower() not in allowed_types:
            raise serializers.ValidationError('Format accepté : JPEG, PNG ou WEBP.')
        return image


# --- Quiz Serializers ---
class OptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Option
        fields = ('id', 'text', 'is_correct')


class StudentOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Option
        fields = ('id', 'text')


class QuestionSerializer(serializers.ModelSerializer):
    options = OptionSerializer(many=True, read_only=True)

    class Meta:
        model = Question
        fields = ('id', 'text', 'order', 'options')


class StudentQuestionSerializer(serializers.ModelSerializer):
    options = StudentOptionSerializer(many=True, read_only=True)

    class Meta:
        model = Question
        fields = ('id', 'text', 'order', 'options')


def _user_has_passed_quiz(user, quiz) -> bool:
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    return (
        Attempt.objects.filter(user=user, quiz=quiz, passed=True).exists()
        or Certification.objects.filter(user=user, quiz=quiz).exists()
    )


class QuizListSerializer(serializers.ModelSerializer):
    attempts_count = serializers.SerializerMethodField()
    has_passed = serializers.SerializerMethodField()

    class Meta:
        model = Quiz
        fields = ('id','title', 'description', 'category', 'difficulty', 'trainer_name',
                 'timer_minutes', 'min_score_percentage', 'max_attempts', 'validity_hours', 'questions','expiration_date','is_active', 'attempts_count', 'has_passed')

    def get_attempts_count(self, obj):
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            return obj.attempts.filter(user=request.user).count()
        return 0

    def get_has_passed(self, obj):
        request = self.context.get('request')
        return _user_has_passed_quiz(getattr(request, 'user', None), obj)

    def to_representation(self, instance):
        # Only return active and non-expired quizzes
        if not instance.is_available:
            return None
        return super().to_representation(instance)


class QuizDetailSerializer(serializers.ModelSerializer):
    questions = StudentQuestionSerializer(many=True, read_only=True)
    has_passed = serializers.SerializerMethodField()

    class Meta:
        model = Quiz
        fields = ('id', 'title', 'description', 'category', 'difficulty', 'trainer_name', 
                 'timer_minutes', 'min_score_percentage', 'max_attempts', 'has_passed', 'questions')

    def get_has_passed(self, obj):
        request = self.context.get('request')
        return _user_has_passed_quiz(getattr(request, 'user', None), obj)

    def to_representation(self, instance):
        # Only return active and non-expired quizzes
        if not instance.is_available:
            raise serializers.ValidationError("Ce quiz n'est pas disponible.")
        return super().to_representation(instance)


class QuizCreateSerializer(serializers.ModelSerializer):
    questions = serializers.ListField(write_only=True, min_length=1)

    class Meta:
        model = Quiz
        fields = ('title', 'description', 'category', 'difficulty', 'trainer_name',
                 'timer_minutes', 'min_score_percentage', 'max_attempts', 'validity_hours', 'questions')

    def validate_questions(self, value):
        if not value:
            raise serializers.ValidationError("Au moins une question est requise.")
        
        for question in value:
            if not question.get('text'):
                raise serializers.ValidationError("Chaque question doit avoir un texte.")
            
            if not question.get('options') or len(question['options']) < 2:
                raise serializers.ValidationError("Chaque question doit avoir au moins 2 options.")
            
            has_correct = False
            for option in question['options']:
                if not option.get('text'):
                    raise serializers.ValidationError("Chaque option doit avoir un texte.")
                if option.get('is_correct'):
                    has_correct = True
            
            if not has_correct:
                raise serializers.ValidationError("Chaque question doit avoir une réponse correcte.")
        
        return value

    def create(self, validated_data):
        from datetime import timedelta
        questions_data = validated_data.pop('questions')
        
        # Calculer la date d'expiration
        validity_hours = validated_data.get('validity_hours', 24)
        expiration_date = timezone.now() + timedelta(hours=validity_hours)
        validated_data['expiration_date'] = expiration_date
        
        quiz = Quiz.objects.create(**validated_data)
        
        for i, question_data in enumerate(questions_data, 1):
            options_data = question_data.pop('options')
            question = Question.objects.create(quiz=quiz, order=i, **question_data)
            
            for option_data in options_data:
                Option.objects.create(question=question, **option_data)
        
        return quiz


# --- Attempt Serializers ---
class AttemptSubmitSerializer(serializers.Serializer):
    answers = serializers.JSONField()

    def validate_answers(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Les réponses doivent être au format JSON.")
        return value


class AttemptResultSerializer(serializers.ModelSerializer):
    quiz_title = serializers.CharField(source='quiz.title', read_only=True)
    remaining_attempts = serializers.SerializerMethodField()

    class Meta:
        model = Attempt
        fields = ('id', 'quiz', 'quiz_title', 'score', 'passed', 'attempt_date', 'remaining_attempts')

    def get_remaining_attempts(self, obj):
        if obj.passed or _user_has_passed_quiz(obj.user, obj.quiz):
            return 0
        total_attempts = Attempt.objects.filter(user=obj.user, quiz=obj.quiz).count()
        return max(0, obj.quiz.max_attempts - total_attempts)


class AttemptHistorySerializer(serializers.ModelSerializer):
    quiz_title = serializers.CharField(source='quiz.title', read_only=True)
    quiz_category = serializers.CharField(source='quiz.category', read_only=True)
    min_score_percentage = serializers.IntegerField(source='quiz.min_score_percentage', read_only=True)
    questions_count = serializers.SerializerMethodField()

    class Meta:
        model = Attempt
        fields = (
            'id',
            'quiz',
            'quiz_title',
            'quiz_category',
            'score',
            'passed',
            'attempt_date',
            'min_score_percentage',
            'questions_count',
        )

    def get_questions_count(self, obj):
        return obj.quiz.questions.count()


# --- Certification Serializers ---
class CertificationSerializer(serializers.ModelSerializer):
    quiz_title = serializers.CharField(source='quiz.title', read_only=True)

    class Meta:
        model = Certification
        fields = ('id', 'quiz', 'quiz_title', 'obtained_date', 'png_file', 'pdf_file')


# --- Admin Serializers ---
class UserListSerializer(serializers.ModelSerializer):
    certifications_count = serializers.SerializerMethodField()
    badges_count = serializers.SerializerMethodField()
    profile_image_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'email',
            'first_name',
            'last_name',
            'profile_image',
            'profile_image_url',
            'phone_number',
            'country',
            'country_code',
            'country_confirmed',
            'role',
            'points',
            'badges_count',
            'created_at',
            'certifications_count',
            'is_verified',
            'is_active',
        )

    def get_certifications_count(self, obj):
        return obj.certifications.count()

    def get_badges_count(self, obj):
        return obj.user_badges.count()

    def get_profile_image_url(self, obj):
        return _build_media_url(obj.profile_image, self.context.get('request'))


class QuizAdminSerializer(serializers.ModelSerializer):
    questions_count = serializers.SerializerMethodField()
    attempts_count = serializers.SerializerMethodField()
    certifications_count = serializers.SerializerMethodField()
    pass_rate = serializers.SerializerMethodField()
    questions = QuestionSerializer(many=True, read_only=True)

    class Meta:
        model = Quiz
        fields = ('id', 'title', 'description', 'category', 'difficulty', 'trainer_name',
                 'timer_minutes', 'min_score_percentage', 'max_attempts', 'validity_hours',
                 'expiration_date', 'is_active', 'created_at', 'questions_count', 'attempts_count',
                 'certifications_count', 'pass_rate', 'questions')

    def get_questions_count(self, obj):
        return obj.questions.count()

    def get_attempts_count(self, obj):
        return obj.attempts.count()

    def get_certifications_count(self, obj):
        return obj.certifications.count()

    def get_pass_rate(self, obj):
        total = obj.attempts.count()
        if total == 0:
            return 0.0
        passed = obj.attempts.filter(passed=True).count()
        return round((passed / total) * 100, 1)


class QuizAdminUpdateSerializer(serializers.ModelSerializer):
    questions = serializers.ListField(write_only=True, required=False)

    class Meta:
        model = Quiz
        fields = ('title', 'description', 'category', 'difficulty', 'trainer_name',
                 'timer_minutes', 'min_score_percentage', 'max_attempts', 'validity_hours',
                 'is_active', 'expiration_date', 'questions')

    def update(self, instance, validated_data):
        questions_data = validated_data.pop('questions', None)

        # Mettre à jour les champs du quiz
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        # Si des questions sont fournies, les mettre à jour
        if questions_data is not None:
            # Supprimer les questions existantes
            instance.questions.all().delete()

            # Créer les nouvelles questions
            for i, question_data in enumerate(questions_data, 1):
                options_data = question_data.pop('options', [])
                question_data.pop('order', None)  # Supprimer order si présent pour éviter le conflit
                question_data.pop('id', None)
                question = Question.objects.create(quiz=instance, order=i, **question_data)

                for option_data in options_data:
                    option_data.pop('id', None)
                    Option.objects.create(question=question, **option_data)

        return instance


class PlatformSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformSettings
        fields = (
            'platform_name',
            'support_email',
            'default_min_score_percentage',
            'default_max_attempts',
            'default_timer_minutes',
            'default_validity_hours',
            'updated_at',
        )
        read_only_fields = ('updated_at',)

    def validate_default_min_score_percentage(self, value):
        if value < 1 or value > 100:
            raise serializers.ValidationError('Le seuil de réussite doit être compris entre 1 et 100 %.')
        return value

    def validate_default_max_attempts(self, value):
        if value < 1:
            raise serializers.ValidationError('Le nombre de tentatives doit être au moins 1.')
        return value

    def validate_default_timer_minutes(self, value):
        if value < 1:
            raise serializers.ValidationError('La durée par défaut doit être au moins 1 minute.')
        return value

    def validate_default_validity_hours(self, value):
        if value < 1:
            raise serializers.ValidationError('La validité par défaut doit être au moins 1 heure.')
        return value


class StatsSerializer(serializers.Serializer):
    total_users = serializers.IntegerField()
    total_quizzes = serializers.IntegerField()
    active_quizzes = serializers.IntegerField(required=False)
    total_attempts = serializers.IntegerField()
    total_certifications = serializers.IntegerField()
    success_rate = serializers.FloatField()
    users_growth = serializers.FloatField()
    quizzes_growth = serializers.FloatField()
    attempts_growth = serializers.FloatField()
    certifications_growth = serializers.FloatField()
    quiz_performance = serializers.ListField(required=False)
    daily_activity = serializers.ListField(required=False)
    feedback_summary = serializers.DictField(required=False)
    top_countries = serializers.ListField(required=False)
    badges_summary = serializers.DictField(required=False)
    active_polls_count = serializers.IntegerField(required=False)


# --- Badges, Feedback & Theme Poll Serializers ---
class BadgeSerializer(serializers.ModelSerializer):
    unlocked_count = serializers.SerializerMethodField()

    class Meta:
        model = Badge
        fields = (
            'id',
            'name',
            'description',
            'icon',
            'color',
            'criteria_type',
            'threshold_value',
            'points_reward',
            'is_active',
            'unlocked_count',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'unlocked_count', 'created_at', 'updated_at')

    def get_unlocked_count(self, obj):
        return getattr(obj, 'unlocked_total', obj.unlocked_by.count())

    def validate_threshold_value(self, value):
        if value < 1:
            raise serializers.ValidationError("Le seuil doit être d'au moins 1.")
        return value


class QuizFeedbackSerializer(serializers.ModelSerializer):
    user_name = serializers.SerializerMethodField()
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_country = serializers.CharField(source='user.country', read_only=True)
    quiz_title = serializers.CharField(source='quiz.title', read_only=True)

    class Meta:
        model = QuizFeedback
        fields = (
            'id',
            'quiz',
            'quiz_title',
            'user',
            'user_name',
            'user_email',
            'user_country',
            'rating',
            'comment',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'quiz', 'quiz_title', 'user', 'user_name', 'user_email', 'user_country', 'created_at', 'updated_at')

    def get_user_name(self, obj):
        return f"{obj.user.first_name} {obj.user.last_name}".strip() or obj.user.email

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError('La note doit être comprise entre 1 et 5.')
        return value


class ThemeOptionSerializer(serializers.ModelSerializer):
    votes_count = serializers.SerializerMethodField()
    percentage = serializers.SerializerMethodField()

    class Meta:
        model = ThemeOption
        fields = ('id', 'title', 'description', 'order', 'votes_count', 'percentage')

    def get_votes_count(self, obj):
        return getattr(obj, 'votes_total', obj.votes.count())

    def get_percentage(self, obj):
        total = self.context.get('total_votes')
        if total is None:
            total = obj.poll.votes.count()
        if not total:
            return 0.0
        votes_count = self.get_votes_count(obj)
        return round((votes_count / total) * 100, 1)


class ThemePollSerializer(serializers.ModelSerializer):
    options = serializers.SerializerMethodField()
    total_votes = serializers.SerializerMethodField()
    user_voted_option_id = serializers.SerializerMethodField()
    is_expired = serializers.ReadOnlyField()
    is_open = serializers.ReadOnlyField()

    class Meta:
        model = ThemePoll
        fields = (
            'id',
            'title',
            'description',
            'expiration_date',
            'is_active',
            'is_expired',
            'is_open',
            'total_votes',
            'user_voted_option_id',
            'options',
            'created_at',
            'updated_at',
        )

    def get_total_votes(self, obj):
        return obj.votes.count()

    def get_options(self, obj):
        total_votes = self.get_total_votes(obj)
        options_qs = obj.options.all().order_by('order', 'created_at')
        return ThemeOptionSerializer(
            options_qs,
            many=True,
            context={'total_votes': total_votes},
        ).data

    def get_user_voted_option_id(self, obj):
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            vote = obj.votes.filter(user=request.user).first()
            return str(vote.option_id) if vote else None
        return None


class ThemePollCreateUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200)
    description = serializers.CharField(required=False, allow_blank=True, default='')
    expiration_date = serializers.DateTimeField()
    is_active = serializers.BooleanField(required=False, default=True)
    options = serializers.ListField(child=serializers.DictField(), required=True)

    def validate_options(self, value):
        cleaned = []
        for item in value:
            opt_title = str(item.get('title') or '').strip()
            if opt_title:
                cleaned.append({
                    'id': item.get('id'),
                    'title': opt_title[:200],
                    'description': str(item.get('description') or '').strip(),
                })
        if len(cleaned) < 2:
            raise serializers.ValidationError('Un vote doit contenir au minimum 2 thèmes.')
        return cleaned

    def create(self, validated_data):
        options_data = validated_data.pop('options')
        user = self.context.get('request').user if self.context.get('request') else None
        poll = ThemePoll.objects.create(created_by=user, **validated_data)
        for idx, opt in enumerate(options_data, 1):
            ThemeOption.objects.create(
                poll=poll,
                title=opt['title'],
                description=opt['description'],
                order=idx,
            )
        return poll

    def update(self, instance, validated_data):
        options_data = validated_data.pop('options', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if options_data is not None:
            existing_by_id = {str(o.id): o for o in instance.options.all()}
            kept_ids = []
            for idx, opt in enumerate(options_data, 1):
                opt_id = str(opt.get('id')) if opt.get('id') else None
                if opt_id and opt_id in existing_by_id:
                    existing = existing_by_id[opt_id]
                    existing.title = opt['title']
                    existing.description = opt['description']
                    existing.order = idx
                    existing.save(update_fields=['title', 'description', 'order'])
                    kept_ids.append(existing.id)
                else:
                    created = ThemeOption.objects.create(
                        poll=instance,
                        title=opt['title'],
                        description=opt['description'],
                        order=idx,
                    )
                    kept_ids.append(created.id)
            instance.options.exclude(id__in=kept_ids).delete()

        return instance
