from django.urls import path
from .views import (
    RegisterView, LoginView, ProfileView, ChangePasswordView, token_refresh, verify_email, forgot_password, reset_password,
    QuizListView, QuizDetailView, QuizAttemptView, quiz_session_progress, QuizFeedbackView,
    AttemptListView, AttemptDetailView,
    CertificationListView, verify_certification, certification_png, certification_pdf,
    leaderboard_view, student_badges_view, theme_polls_view, theme_poll_vote,
    admin_stats, recent_activity, security_data, admin_device_revoke, UserListView, UserCreateView, UserUpdateView, UserDeleteView,
    QuizAdminListView, QuizAdminCreateView, QuizAdminDetailView, admin_quiz_toggle, admin_quiz_duplicate, admin_quiz_results,
    AdminSettingsView,
    AdminBadgeListCreateView, AdminBadgeDetailView, admin_sync_points_and_badges,
    AdminThemePollListCreateView, AdminThemePollDetailView, admin_feedback_list,
)

urlpatterns = [
    # Authentication
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/verify-email/', verify_email, name='verify_email'),
    path('auth/forgot-password/', forgot_password, name='forgot_password'),
    path('auth/reset-password/', reset_password, name='reset_password'),
    path('auth/token/refresh/', token_refresh, name='token_refresh'),
    path('auth/me/', ProfileView.as_view(), name='profile'),
    path('auth/change-password/', ChangePasswordView.as_view(), name='change_password'),

    # Quiz (Student)
    path('quizzes/', QuizListView.as_view(), name='quiz_list'),
    path('quizzes/<uuid:id>/', QuizDetailView.as_view(), name='quiz_detail'),
    path('quizzes/<uuid:id>/session/', quiz_session_progress, name='quiz_session_progress'),
    path('quizzes/<uuid:id>/attempt/', QuizAttemptView.as_view(), name='quiz_attempt'),
    path('quizzes/<uuid:id>/feedback/', QuizFeedbackView.as_view(), name='quiz_feedback'),
    path('attempts/', AttemptListView.as_view(), name='attempt_list'),
    path('attempts/<uuid:attempt_id>/', AttemptDetailView.as_view(), name='attempt_detail'),

    # Community (Points, Badges, Leaderboards, Theme Voting)
    path('leaderboard/', leaderboard_view, name='leaderboard'),
    path('badges/', student_badges_view, name='student_badges'),
    path('theme-polls/', theme_polls_view, name='theme_polls'),
    path('theme-polls/<uuid:poll_id>/vote/', theme_poll_vote, name='theme_poll_vote'),

    # Certifications (Student + Public verification)
    path('certifications/', CertificationListView.as_view(), name='certification_list'),
    path('certifications/verify/<str:certification_id>/', verify_certification, name='verify_certification'),
    path('certifications/<uuid:certification_id>/png/', certification_png, name='certification_png'),
    path('certifications/<uuid:certification_id>/pdf/', certification_pdf, name='certification_pdf'),

    # Admin
    path('admin/stats/', admin_stats, name='admin_stats'),
    path('admin/recent-activity/', recent_activity, name='admin_recent_activity'),
    path('admin/security/', security_data, name='admin_security'),
    path('admin/security/devices/<uuid:device_id>/revoke/', admin_device_revoke, name='admin_device_revoke'),
    path('admin/settings/', AdminSettingsView.as_view(), name='admin_settings'),
    path('admin/badges/', AdminBadgeListCreateView.as_view(), name='admin_badges'),
    path('admin/badges/sync-points/', admin_sync_points_and_badges, name='admin_sync_points_and_badges'),
    path('admin/badges/<uuid:badge_id>/', AdminBadgeDetailView.as_view(), name='admin_badge_detail'),
    path('admin/theme-polls/', AdminThemePollListCreateView.as_view(), name='admin_theme_polls'),
    path('admin/theme-polls/<uuid:poll_id>/', AdminThemePollDetailView.as_view(), name='admin_theme_poll_detail'),
    path('admin/feedback/', admin_feedback_list, name='admin_feedback'),
    path('admin/users/', UserListView.as_view(), name='admin_users'),
    path('admin/users/create/', UserCreateView.as_view(), name='admin_user_create'),
    path('admin/users/<uuid:user_id>/', UserUpdateView.as_view(), name='admin_user_update'),
    path('admin/users/<uuid:user_id>/delete/', UserDeleteView.as_view(), name='admin_user_delete'),
    path('admin/quizzes/', QuizAdminListView.as_view(), name='admin_quiz_list'),
    path('admin/quizzes/create/', QuizAdminCreateView.as_view(), name='admin_quiz_create'),
    path('admin/quizzes/<uuid:quiz_id>/', QuizAdminDetailView.as_view(), name='admin_quiz_detail'),
    path('admin/quizzes/<uuid:quiz_id>/toggle/', admin_quiz_toggle, name='admin_quiz_toggle'),
    path('admin/quizzes/<uuid:quiz_id>/duplicate/', admin_quiz_duplicate, name='admin_quiz_duplicate'),
    path('admin/quizzes/<uuid:quiz_id>/results/', admin_quiz_results, name='admin_quiz_results'),
]
