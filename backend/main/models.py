from django.db import models

# Create your models here.
import uuid
from django.db import models
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.utils import timezone

# --- Helper function for UUID generation ---
# Define a named function to generate UUIDs, which Django can serialize.
def generate_uuid_pk():
    return str(uuid.uuid4())

# --- Rôles d'Utilisateur ---
# Nous allons utiliser une énumération pour les rôles afin de garantir la cohérence.
class UserRole(models.TextChoices):
    STUDENT = 'student', 'Student'
    ADMIN = 'admin', 'Admin'


# --- Custom User Manager (Optionnel mais recommandé pour AbstractUser) ---
# Ceci permet de gérer la création d'utilisateurs avec nos champs personnalisés.
class CustomUserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('The Email field must be set')
        email = self.normalize_email(email)
        extra_fields.setdefault('username', email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', UserRole.ADMIN)  # Admin par défaut
        extra_fields.setdefault('username', email)

        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')

        return self.create_user(email, password, **extra_fields)


# --- 1. User (Utilisateur) ---
class User(AbstractUser):
    # Utilise un UUID comme clé primaire
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    email = models.EmailField(unique=True, blank=False, null=False)
    role = models.CharField(
        max_length=20,
        choices=UserRole.choices,
        default=UserRole.STUDENT  # Rôle par défaut
    )
    first_name = models.CharField(max_length=150, blank=False)
    last_name = models.CharField(max_length=150, blank=False)
    profile_image = models.ImageField(upload_to='profile_images/', blank=True, null=True, help_text="Photo de profil de l'utilisateur")
    phone_number = models.CharField(max_length=20, blank=True, null=True, help_text="Numéro de téléphone")
    country = models.CharField(max_length=100, blank=True, null=True, help_text="Pays de résidence")
    country_code = models.CharField(max_length=5, blank=True, null=True, help_text="Code pays (ex: FR, US, etc.)")
    country_confirmed = models.BooleanField(default=False, help_text="Pays confirmé par l'utilisateur lors de sa première connexion")
    points = models.PositiveIntegerField(default=0, help_text="Points cumulés par l'utilisateur")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)  # Pour activer/désactiver le compte
    is_staff = models.BooleanField(default=False)  # Si l'utilisateur peut accéder à l'interface d'administration
    is_verified = models.BooleanField(default=False, verbose_name='Email vérifié')
    verification_code = models.CharField(max_length=6, null=True, blank=True, verbose_name='Code de vérification')
    verification_code_created_at = models.DateTimeField(null=True, blank=True, verbose_name='Date de création du code')
    reset_password_code = models.CharField(max_length=6, null=True, blank=True, verbose_name='Code de réinitialisation')
    reset_password_code_created_at = models.DateTimeField(null=True, blank=True, verbose_name='Date de création du code de réinitialisation')
    # Indique que 'email' est utilisé comme champ d'identification unique
    USERNAME_FIELD = 'email'
    # 'username' et 'email' sont requis par défaut, mais nous utilisons 'email' pour la connexion.
    # Les champs listés ici seront demandés lors de la création d'un superutilisateur via createsuperuser.
    REQUIRED_FIELDS = []

    objects = CustomUserManager()  # Utilise notre gestionnaire d'utilisateurs personnalisé

    class Meta:
        verbose_name = "Utilisateur"
        verbose_name_plural = "Utilisateurs"
        indexes = [
            models.Index(fields=['email']),
            models.Index(fields=['role']),
            models.Index(fields=['country']),
            models.Index(fields=['role', 'points']),
        ]

    def __str__(self):
        return f"{self.email} ({self.get_role_display()})"


# --- 2. Quiz ---
class Quiz(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    title = models.CharField(max_length=200, blank=False)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=100, blank=True)
    difficulty = models.CharField(
        max_length=20,
        choices=[('easy', 'Easy'), ('medium', 'Medium'), ('hard', 'Hard')],
        default='medium'
    )
    trainer_name = models.CharField(max_length=150, blank=False)
    timer_minutes = models.PositiveIntegerField(default=30, help_text="Durée du quiz en minutes")
    min_score_percentage = models.PositiveIntegerField(default=80, help_text="Score minimum de réussite en pourcentage")
    max_attempts = models.PositiveIntegerField(default=2, help_text="Nombre maximum d'essais")
    validity_hours = models.PositiveIntegerField(default=24, help_text="Durée de validité en heures (24 ou 48)")
    expiration_date = models.DateTimeField(help_text="Date d'expiration calculée automatiquement")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Quiz"
        verbose_name_plural = "Quizzes"
        indexes = [
            models.Index(fields=['is_active', 'expiration_date']),
            models.Index(fields=['category']),
            models.Index(fields=['difficulty']),
        ]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        # Calculer automatiquement la date d'expiration à la création
        if not self.id and not self.expiration_date:
            from datetime import timedelta
            self.expiration_date = timezone.now() + timedelta(hours=self.validity_hours)
        super().save(*args, **kwargs)

    @property
    def is_expired(self):
        return timezone.now() > self.expiration_date

    @property
    def is_available(self):
        return self.is_active and not self.is_expired


# --- 3. Question ---
class Question(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE, related_name='questions')
    text = models.TextField(blank=False)
    order = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Question"
        verbose_name_plural = "Questions"
        ordering = ['order']
        indexes = [
            models.Index(fields=['quiz', 'order']),
        ]

    def __str__(self):
        return f"Question {self.order} of {self.quiz.title}"


# --- 4. Option ---
class Option(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='options')
    text = models.TextField(blank=False)
    is_correct = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Option"
        verbose_name_plural = "Options"
        indexes = [
            models.Index(fields=['question']),
        ]

    def __str__(self):
        return f"Option for {self.question}"


# --- 5. Attempt (Tentative) ---
class Attempt(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='attempts')
    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE, related_name='attempts')
    score = models.PositiveIntegerField(default=0, help_text="Score obtenu en pourcentage")
    passed = models.BooleanField(default=False, help_text="Résultat : réussi ou échoué")
    attempt_date = models.DateTimeField(auto_now_add=True)
    answers = models.JSONField(default=dict, help_text="Réponses soumises au format JSON")

    class Meta:
        verbose_name = "Tentative"
        verbose_name_plural = "Tentatives"
        indexes = [
            models.Index(fields=['user', 'quiz']),
            models.Index(fields=['quiz', 'passed']),
            models.Index(fields=['attempt_date']),
        ]
        unique_together = ['user', 'quiz', 'attempt_date']  # Éviter les doublons de tentative

    def __str__(self):
        return f"Tentative de {self.user.email} pour {self.quiz.title}"


class QuizSession(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='quiz_sessions')
    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE, related_name='sessions')
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    answers = models.JSONField(default=dict, blank=True)
    is_completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "Session de quiz"
        verbose_name_plural = "Sessions de quiz"
        indexes = [
            models.Index(fields=['user', 'quiz', 'is_completed']),
            models.Index(fields=['expires_at']),
        ]

    @property
    def remaining_seconds(self) -> int:
        delta = (self.expires_at - timezone.now()).total_seconds()
        return max(0, int(delta))

    def __str__(self):
        return f"Session de {self.user.email} - {self.quiz.title}"


# --- 6. Certification (Attestation) ---
class Certification(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='certifications')
    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE, related_name='certifications')
    obtained_date = models.DateTimeField(auto_now_add=True)
    png_file = models.ImageField(upload_to='media/badges/', blank=True, null=True)
    pdf_file = models.FileField(upload_to='media/badges/', blank=True, null=True)

    class Meta:
        verbose_name = "Attestation"
        verbose_name_plural = "Attestations"
        indexes = [
            models.Index(fields=['user', 'obtained_date']),
            models.Index(fields=['quiz']),
        ]
        unique_together = ['user', 'quiz']  # Un utilisateur ne peut avoir qu'une attestation par quiz

    def __str__(self):
        return f"Attestation de {self.user.email} pour {self.quiz.title}"



class DeviceManager(models.Manager):
    """Gestionnaire personnalisé pour le modèle Device"""
    
    def get_user_devices(self, user):
        """Récupère tous les appareils d'un utilisateur"""
        return self.filter(user=user, active=True)
    
    def get_primary_device(self, user):
        """Récupère l'appareil principal d'un utilisateur"""
        return self.filter(user=user, is_primary=True, active=True).first()
        
    def get_or_create_for_request(self, request, user=None):
        """Obtient ou crée un appareil à partir de la requête"""
        return Device.create_from_request(request, user)
        
    def get_anonymous_devices(self, session_key):
        """Récupère les appareils anonymes pour une clé de session"""
        return self.filter(session_key=session_key, user__isnull=True, active=True)
        
    def transfer_to_user(self, devices, user):
        """Transfère des appareils anonymes à un utilisateur"""
        if not devices:
            return
            
        # Mettre à jour les appareils pour les associer à l'utilisateur
        updated = devices.update(
            user=user,
            session_key=None,  # Nettoyer la clé de session
            is_primary=not self.filter(user=user, is_primary=True).exists()  # Définir comme principal si premier appareil
        )
        
        # Si aucun appareil n'était principal, définir le premier comme principal
        if updated > 0 and not self.filter(user=user, is_primary=True).exists():
            first_device = self.filter(user=user).first()
            if first_device:
                first_device.is_primary = True
                first_device.save(update_fields=['is_primary'])
                
        return updated


class Device(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='devices', null=True, blank=True)
    session_key = models.CharField(max_length=40, blank=True, null=True, db_index=True,
                                 help_text="Session key for anonymous users")
    name = models.CharField(max_length=255, verbose_name="Nom de l'appareil")
    device_type = models.CharField(max_length=100, blank=True, null=True, verbose_name="Type d'appareil")
    os = models.CharField(max_length=100, blank=True, null=True, verbose_name="Système d'exploitation")
    browser = models.CharField(max_length=100, blank=True, null=True, verbose_name="Navigateur")
    ip_address = models.GenericIPAddressField(blank=True, null=True, verbose_name="Adresse IP")
    user_agent = models.TextField(blank=True, null=True, verbose_name="User-Agent")
    location = models.CharField(max_length=255, blank=True, null=True, verbose_name="Localisation")
    is_primary = models.BooleanField(default=False, verbose_name="Appareil principal")
    active = models.BooleanField(default=True, verbose_name="Appareil actif")
    last_login = models.DateTimeField(auto_now=True, verbose_name="Dernière connexion")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Date de création")
    updated_at = models.DateTimeField(auto_now=True, verbose_name="Dernière mise à jour")

    objects = DeviceManager()

    class Meta:
        verbose_name = "Appareil"
        verbose_name_plural = "Appareils"
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'is_primary'],
                condition=models.Q(is_primary=True, user__isnull=False),
                name='unique_primary_device_per_user'
            ),
            models.CheckConstraint(
                check=(
                    models.Q(user__isnull=False) | 
                    (models.Q(user__isnull=True) & ~models.Q(session_key__isnull=True))
                ),
                name='device_has_user_or_session'
            )
        ]
    
    def __str__(self):
        if self.user:
            return f"{self.name} ({self.device_type or 'Inconnu'}) - {self.user.email}"
        return f"{self.name} ({self.device_type or 'Inconnu'}) - Anonyme"
    
    def save(self, *args, **kwargs):
        # S'assurer qu'un seul appareil est marqué comme principal par utilisateur
        if self.is_primary and self.user:
            # Mettre à jour tous les autres appareils de l'utilisateur pour les marquer comme non principaux
            Device.objects.filter(user=self.user, is_primary=True).exclude(pk=self.pk).update(is_primary=False)
        
        # Si l'utilisateur est défini, s'assurer que la session_key est effacée
        if self.user_id and self.session_key:
            self.session_key = None
            
        super().save(*args, **kwargs)
        
        # Si c'est le seul appareil de l'utilisateur, le marquer comme principal
        if self.user and not self.is_primary and not Device.objects.filter(
            user=self.user, is_primary=True
        ).exclude(pk=self.pk).exists():
            self.is_primary = True
            self.save(update_fields=['is_primary'])
    
    def set_as_primary(self):
        """Définit cet appareil comme appareil principal"""
        if not self.user:
            return False
        self.is_primary = True
        self.save()
        return True
    
    def disconnect(self):
        """Déconnecte l'appareil (le marque comme inactif)"""
        self.active = False
        self.save(update_fields=['active'])
        return True

    # type device
    def get_device_type(self):
        if self.device_type == 'Ordinateur':
            return 'Ordinateur'
        elif self.device_type == 'Mobile':
            return 'Mobile'
        elif self.device_type == 'Tablette':
            return 'Tablette'
        else:
            return 'Inconnu'
    
    @classmethod
    def create_from_request(cls, request, user=None):
        """Crée un nouvel appareil à partir de la requête"""
        from user_agents import parse
        
        # Récupérer les informations de l'utilisateur
        user_agent_str = request.META.get('HTTP_USER_AGENT', '')
        user_agent = parse(user_agent_str)
        
        # Récupérer l'adresse IP
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = request.META.get('REMOTE_ADDR')
        
        # Créer un nom d'appareil lisible
        device_name = f"{user_agent.device.brand or 'Inconnu'} {user_agent.device.model or ''} ({user_agent.os.family})"
        device_name = device_name.strip()
        
        # Déterminer si c'est un utilisateur anonyme ou authentifié
        session_key = request.session.session_key if hasattr(request, 'session') else None
        
        # Vérifier si un appareil similaire existe déjà
        lookup = {
            'user_agent': user_agent_str[:255],
        }
        
        if user and user.is_authenticated:
            lookup['user'] = user
        elif session_key:
            lookup['session_key'] = session_key
            lookup['user__isnull'] = True
        else:
            # Impossible de créer un appareil sans utilisateur ni session
            return None
            
        device, created = cls.objects.get_or_create(
            **lookup,
            defaults={
                'name': device_name[:255],
                'device_type': user_agent.device.family,
                'os': f"{user_agent.os.family} {user_agent.os.version_string or ''}".strip(),
                'browser': f"{user_agent.browser.family} {user_agent.browser.version_string or ''}".strip(),
                'ip_address': ip,
                'session_key': session_key if not user or not user.is_authenticated else None,
                'is_primary': user and not cls.objects.filter(user=user, is_primary=True).exists()
            }
        )
        
        # Mettre à jour la dernière connexion
        if not created:
            update_fields = ['last_login']
            
            # Mettre à jour l'utilisateur si nécessaire (passage d'anonyme à connecté)
            if user and user.is_authenticated and (not device.user or device.user != user):
                device.user = user
                device.session_key = None  # Nettoyer la clé de session
                update_fields.extend(['user', 'session_key'])
                
                # Si c'est le premier appareil de l'utilisateur, le marquer comme principal
                if not cls.objects.filter(user=user, is_primary=True).exists():
                    device.is_primary = True
                    update_fields.append('is_primary')
            
            device.save(update_fields=update_fields)
        
        return device

class IP(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    ip = models.CharField(max_length=255, null=True, blank=True)
    device = models.ForeignKey(Device, on_delete=models.SET_NULL, null=True, blank=True) # device
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = "IP"
        verbose_name_plural = "IPs"
        indexes = [
            models.Index(fields=['user']),
            models.Index(fields=['ip']),
        ]
    
    def __str__(self):
        username = self.user.username if self.user else 'Anonymous'
        return f"{self.ip} - {username}"
        # return f"{self.user} {self.ip}"


class PlatformSettings(models.Model):
    id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    platform_name = models.CharField(max_length=150, default='IT HUB Certification')
    support_email = models.EmailField(default='support@ithub.bj')
    default_min_score_percentage = models.PositiveIntegerField(default=80)
    default_max_attempts = models.PositiveIntegerField(default=2)
    default_timer_minutes = models.PositiveIntegerField(default=30)
    default_validity_hours = models.PositiveIntegerField(default=24)
    default_badges_seeded = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Paramètres de la plateforme"
        verbose_name_plural = "Paramètres de la plateforme"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return self.platform_name


# --- 7. Points, Badges, Quiz Feedback & Theme Voting ---
class PointTransaction(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='point_transactions')
    points = models.IntegerField()
    reason = models.CharField(max_length=255)
    category = models.CharField(
        max_length=32,
        choices=[
            ('quiz_attempt', 'Participation quiz'),
            ('quiz_passed', 'Réussite quiz'),
            ('perfect_score', 'Score parfait'),
            ('certification', 'Certification obtenue'),
            ('badge_unlock', 'Badge débloqué'),
            ('feedback', 'Avis sur quiz'),
            ('theme_vote', 'Vote de thème'),
            ('manual', 'Attribution'),
        ],
        default='quiz_attempt',
    )
    reference_id = models.CharField(max_length=64, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Transaction de points"
        verbose_name_plural = "Transactions de points"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['category']),
        ]

    def __str__(self):
        return f"{self.user.email}: +{self.points} pts ({self.reason})"


class BadgeCriteriaType(models.TextChoices):
    # 1. Évaluations & Parcours (9)
    ATTEMPTS_COUNT = 'attempts_count', 'Tentatives complétées'
    UNIQUE_QUIZZES_ATTEMPTED = 'unique_quizzes_attempted', 'Quiz distincts explorés'
    QUIZZES_PASSED = 'quizzes_passed', 'Quiz réussis'
    CERTIFICATIONS_COUNT = 'certifications_count', 'Certifications obtenues'
    QUIZ_SESSIONS_COMPLETED = 'quiz_sessions_completed', 'Sessions chronométrées terminées'
    QUESTIONS_ANSWERED_TOTAL = 'questions_answered_total', 'Questions répondues au total'
    FIRST_TRY_PASSES = 'first_try_passes', 'Réussites dès le 1er essai'
    COMEBACK_PASSES = 'comeback_passes', 'Réussites après un échec'
    MAX_SCORE_REACHED = 'max_score_reached', 'Meilleur score atteint (%)'

    # 2. Précision & Excellence (7)
    PERFECT_SCORE = 'perfect_score', 'Scores parfaits (100%)'
    FIRST_TRY_PERFECT = 'first_try_perfect', '100% dès le 1er essai'
    SCORE_90_PLUS = 'score_90_plus', 'Scores >= 90%'
    SCORE_80_PLUS = 'score_80_plus', 'Scores >= 80%'
    WIN_STREAK = 'win_streak', 'Série de réussites consécutives'
    PERFECT_STREAK = 'perfect_streak', 'Série de 100% consécutifs'
    PASS_RATE_PCT = 'pass_rate_pct', 'Taux de réussite global (%)'

    # 3. Difficulté & Chrono (8)
    EASY_QUIZZES_PASSED = 'easy_quizzes_passed', 'Quiz Faciles réussis'
    MEDIUM_QUIZZES_PASSED = 'medium_quizzes_passed', 'Quiz Moyens réussis'
    HARD_QUIZZES_PASSED = 'hard_quizzes_passed', 'Quiz Difficiles réussis'
    HARD_PERFECT_SCORES = 'hard_perfect_scores', 'Scores 100% en niveau Difficile'
    SPEEDRUN_PASSES = 'speedrun_passes', 'Speedrun (< 50% du temps)'
    LIGHTNING_PASSES = 'lightning_passes', 'Éclair (< 5 min)'
    CLUTCH_PASSES = 'clutch_passes', 'In extremis (< 2 min restantes)'
    MARGIN_20_PASSES = 'margin_20_passes', 'Domination (seuil + 20%)'

    # 4. Spécialisations Tech (12)
    CATEGORIES_EXPLORED = 'categories_explored', 'Domaines tech explorés'
    CATEGORIES_CERTIFIED = 'categories_certified', 'Domaines tech certifiés'
    CAT_CLOUD_PASSED = 'cat_cloud_passed', 'Quiz Cloud réussis'
    CAT_DEVOPS_PASSED = 'cat_devops_passed', 'Quiz DevOps réussis'
    CAT_SECURITY_PASSED = 'cat_security_passed', 'Quiz Sécurité & Cyber réussis'
    CAT_BACKEND_PASSED = 'cat_backend_passed', 'Quiz Backend réussis'
    CAT_FRONTEND_PASSED = 'cat_frontend_passed', 'Quiz Frontend réussis'
    CAT_DATA_AI_PASSED = 'cat_data_ai_passed', 'Quiz Data & IA réussis'
    CAT_MOBILE_PASSED = 'cat_mobile_passed', 'Quiz Mobile réussis'
    CAT_DATABASE_PASSED = 'cat_database_passed', 'Quiz Bases de données réussis'
    CAT_NETWORK_PASSED = 'cat_network_passed', 'Quiz Réseaux réussis'
    CAT_EMERGING_PASSED = 'cat_emerging_passed', 'Quiz Blockchain & IoT réussis'

    # 5. Régularité & Rythme (6)
    ACTIVE_DAYS_COUNT = 'active_days_count', 'Jours d’activité distincts'
    DAILY_STREAK = 'daily_streak', 'Série de jours consécutifs'
    EARLY_BIRD_ATTEMPTS = 'early_bird_attempts', 'Lève-tôt (05h-09h)'
    NIGHT_OWL_ATTEMPTS = 'night_owl_attempts', 'Oiseau de nuit (22h-04h)'
    WEEKEND_ATTEMPTS = 'weekend_attempts', 'Sessions du week-end'
    ACCOUNT_SENIORITY_DAYS = 'account_seniority_days', 'Ancienneté sur IT HUB (jours)'

    # 6. Communauté & Contribution (7)
    FEEDBACK_COUNT = 'feedback_count', 'Avis publiés'
    DETAILED_FEEDBACK_COUNT = 'detailed_feedback_count', 'Avis détaillés (>= 30 car.)'
    FIVE_STAR_REVIEWS_GIVEN = 'five_star_reviews_given', 'Notes 5 étoiles attribuées'
    VOTES_COUNT = 'votes_count', 'Votes effectués'
    WINNING_POLL_VOTES = 'winning_poll_votes', 'Votes sur thème en tête'
    COMMUNITY_ACTIONS_TOTAL = 'community_actions_total', 'Actions communautaires cumulées'
    UNIQUE_TRAINERS_PASSED = 'unique_trainers_passed', 'Formateurs Meet validés'

    # 7. Classement & Prestige (6)
    POINTS_REACHED = 'points_reached', 'Points cumulés'
    QUIZ_POINTS_REACHED = 'quiz_points_reached', 'Points gagnés en quiz'
    BONUS_POINTS_REACHED = 'bonus_points_reached', 'Points bonus & communauté'
    BADGES_UNLOCKED_COUNT = 'badges_unlocked_count', 'Badges déjà débloqués'
    IS_TOP_10_GLOBAL = 'is_top_10_global', 'Top 10 mondial atteint'
    IS_TOP_3_GLOBAL = 'is_top_3_global', 'Podium mondial (Top 3)'
    IS_TOP_3_COUNTRY = 'is_top_3_country', 'Top 3 national atteint'
    IS_COUNTRY_CHAMPION = 'is_country_champion', '#1 de son pays'

    # 8. Profil & Identité (3)
    PROFILE_COMPLETED_PCT = 'profile_completed_pct', 'Profil complété (%)'
    HAS_PROFILE_PHOTO = 'has_profile_photo', 'Photo de profil ajoutée'
    HAS_CONFIRMED_COUNTRY = 'has_confirmed_country', 'Pays confirmé sur le profil'



class Badge(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    name = models.CharField(max_length=120, unique=True)
    description = models.TextField(blank=True)
    icon = models.CharField(max_length=40, default='award')
    color = models.CharField(max_length=32, default='#2563eb')
    criteria_type = models.CharField(
        max_length=40,
        choices=BadgeCriteriaType.choices,
        default=BadgeCriteriaType.CERTIFICATIONS_COUNT,
    )
    threshold_value = models.PositiveIntegerField(default=1)
    points_reward = models.PositiveIntegerField(default=25)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Badge"
        verbose_name_plural = "Badges"
        ordering = ['threshold_value', 'created_at']
        indexes = [
            models.Index(fields=['is_active', 'criteria_type']),
        ]

    def __str__(self):
        return f"{self.name} ({self.criteria_type} >= {self.threshold_value})"


class UserBadge(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='user_badges')
    badge = models.ForeignKey(Badge, on_delete=models.CASCADE, related_name='unlocked_by')
    unlocked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Badge débloqué"
        verbose_name_plural = "Badges débloqués"
        ordering = ['-unlocked_at']
        unique_together = ['user', 'badge']
        indexes = [
            models.Index(fields=['user', 'unlocked_at']),
        ]

    def __str__(self):
        return f"{self.user.email} - {self.badge.name}"


class QuizFeedback(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='quiz_feedbacks')
    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE, related_name='feedbacks')
    attempt = models.ForeignKey(Attempt, on_delete=models.SET_NULL, null=True, blank=True, related_name='feedbacks')
    rating = models.PositiveSmallIntegerField(help_text="Note de 1 à 5 étoiles")
    comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Avis sur quiz"
        verbose_name_plural = "Avis sur quiz"
        ordering = ['-updated_at']
        unique_together = ['user', 'quiz']
        indexes = [
            models.Index(fields=['quiz', 'rating']),
            models.Index(fields=['updated_at']),
        ]

    def __str__(self):
        return f"{self.user.email} -> {self.quiz.title} ({self.rating}/5)"


class ThemePoll(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    expiration_date = models.DateTimeField(help_text="Date limite du vote")
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='created_polls')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Vote de thèmes"
        verbose_name_plural = "Votes de thèmes"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['is_active', 'expiration_date']),
        ]

    @property
    def is_expired(self):
        return timezone.now() > self.expiration_date

    @property
    def is_open(self):
        return self.is_active and not self.is_expired

    def __str__(self):
        return self.title


class ThemeOption(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    poll = models.ForeignKey(ThemePoll, on_delete=models.CASCADE, related_name='options')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Option de thème"
        verbose_name_plural = "Options de thème"
        ordering = ['order', 'created_at']
        indexes = [
            models.Index(fields=['poll', 'order']),
        ]

    def __str__(self):
        return f"{self.poll.title} - {self.title}"


class ThemeVote(models.Model):
    id = models.CharField(max_length=36, primary_key=True, default=generate_uuid_pk, editable=False)
    poll = models.ForeignKey(ThemePoll, on_delete=models.CASCADE, related_name='votes')
    option = models.ForeignKey(ThemeOption, on_delete=models.CASCADE, related_name='votes')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='theme_votes')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Vote d'étudiant"
        verbose_name_plural = "Votes d'étudiants"
        unique_together = ['poll', 'user']
        indexes = [
            models.Index(fields=['poll', 'option']),
            models.Index(fields=['user']),
        ]

    def __str__(self):
        return f"{self.user.email} -> {self.option.title}"