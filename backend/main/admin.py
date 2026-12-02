from django.contrib import admin
from .models import (
    User,
    Quiz,
    Question,
    Option,
    Attempt,
    Certification,
    PlatformSettings,
    PointTransaction,
    Badge,
    UserBadge,
    QuizFeedback,
    ThemePoll,
    ThemeOption,
    ThemeVote,
)


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ('email', 'first_name', 'last_name', 'role', 'points', 'is_active', 'created_at')
    list_filter = ('role', 'is_active', 'created_at')
    search_fields = ('email', 'first_name', 'last_name')
    ordering = ('-created_at',)
    readonly_fields = ('created_at', 'updated_at')
    
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Personal info', {'fields': ('first_name', 'last_name', 'phone_number', 'country', 'country_code', 'profile_image', 'points')}),
        ('Permissions', {'fields': ('role', 'is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Important dates', {'fields': ('last_login', 'date_joined', 'created_at', 'updated_at')}),
    )
    
    def save_model(self, request, obj, form, change):
        if not change:  # Si c'est un nouvel utilisateur
            obj.set_password(obj.password)
        else:
            # Si c'est une modification, ne changer le mot de passe que s'il a été modifié
            if 'password' in form.changed_data:
                obj.set_password(obj.password)
        super().save_model(request, obj, form, change)


@admin.register(Quiz)
class QuizAdmin(admin.ModelAdmin):
    list_display = ('title', 'trainer_name', 'category', 'difficulty', 'is_active', 'expiration_date', 'created_at')
    list_filter = ('category', 'difficulty', 'is_active', 'created_at')
    search_fields = ('title', 'trainer_name', 'description')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'updated_at')


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ('text', 'quiz', 'order', 'created_at')
    list_filter = ('quiz', 'created_at')
    search_fields = ('text', 'quiz__title')
    ordering = ('quiz', 'order')


@admin.register(Option)
class OptionAdmin(admin.ModelAdmin):
    list_display = ('text', 'question', 'is_correct', 'created_at')
    list_filter = ('is_correct', 'created_at')
    search_fields = ('text', 'question__text')


@admin.register(Attempt)
class AttemptAdmin(admin.ModelAdmin):
    list_display = ('user', 'quiz', 'score', 'passed', 'attempt_date')
    list_filter = ('passed', 'attempt_date', 'quiz')
    search_fields = ('user__email', 'quiz__title')
    ordering = ('-attempt_date',)
    readonly_fields = ('id', 'attempt_date')


@admin.register(Certification)
class CertificationAdmin(admin.ModelAdmin):
    list_display = ('user', 'quiz', 'obtained_date', 'png_file', 'pdf_file')
    list_filter = ('obtained_date', 'quiz')
    search_fields = ('user__email', 'quiz__title')
    ordering = ('-obtained_date',)
    readonly_fields = ('id', 'obtained_date')


@admin.register(PlatformSettings)
class PlatformSettingsAdmin(admin.ModelAdmin):
    list_display = ('platform_name', 'support_email', 'default_min_score_percentage', 'default_max_attempts', 'updated_at')


@admin.register(PointTransaction)
class PointTransactionAdmin(admin.ModelAdmin):
    list_display = ('user', 'points', 'category', 'reason', 'created_at')
    list_filter = ('category', 'created_at')
    search_fields = ('user__email', 'reason')


@admin.register(Badge)
class BadgeAdmin(admin.ModelAdmin):
    list_display = ('name', 'criteria_type', 'threshold_value', 'points_reward', 'is_active', 'created_at')
    list_filter = ('criteria_type', 'is_active')
    search_fields = ('name', 'description')


@admin.register(UserBadge)
class UserBadgeAdmin(admin.ModelAdmin):
    list_display = ('user', 'badge', 'unlocked_at')
    list_filter = ('badge', 'unlocked_at')


@admin.register(QuizFeedback)
class QuizFeedbackAdmin(admin.ModelAdmin):
    list_display = ('quiz', 'user', 'rating', 'updated_at')
    list_filter = ('rating', 'quiz')
    search_fields = ('user__email', 'quiz__title', 'comment')


@admin.register(ThemePoll)
class ThemePollAdmin(admin.ModelAdmin):
    list_display = ('title', 'is_active', 'expiration_date', 'created_at')
    list_filter = ('is_active', 'expiration_date')


@admin.register(ThemeOption)
class ThemeOptionAdmin(admin.ModelAdmin):
    list_display = ('title', 'poll', 'order')


@admin.register(ThemeVote)
class ThemeVoteAdmin(admin.ModelAdmin):
    list_display = ('poll', 'option', 'user', 'created_at')

