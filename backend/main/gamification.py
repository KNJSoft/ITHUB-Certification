from django.db import transaction
from django.db.models import F

from .models import (
    Attempt,
    Badge,
    BadgeCriteriaType,
    Certification,
    PlatformSettings,
    PointTransaction,
    QuizFeedback,
    ThemeVote,
    User,
    UserBadge,
)

DEFAULT_STARTER_BADGES = [
    {
        'name': 'Premier Pas',
        'description': 'Complétez votre toute première évaluation sur IT HUB.',
        'icon': 'sparkles',
        'color': '#3b82f6',
        'criteria_type': BadgeCriteriaType.ATTEMPTS_COUNT,
        'threshold_value': 1,
        'points_reward': 20,
    },
    {
        'name': 'Certifié IT HUB',
        'description': 'Décrochez votre première attestation officielle.',
        'icon': 'award',
        'color': '#2563eb',
        'criteria_type': BadgeCriteriaType.CERTIFICATIONS_COUNT,
        'threshold_value': 1,
        'points_reward': 50,
    },
    {
        'name': 'Perfectionniste',
        'description': 'Obtenez un score parfait de 100 % lors d\'un quiz.',
        'icon': 'target',
        'color': '#10b981',
        'criteria_type': BadgeCriteriaType.PERFECT_SCORE,
        'threshold_value': 1,
        'points_reward': 75,
    },
    {
        'name': 'Expert Confirmé',
        'description': 'Cumulez 3 certifications officielles IT HUB.',
        'icon': 'trophy',
        'color': '#f59e0b',
        'criteria_type': BadgeCriteriaType.CERTIFICATIONS_COUNT,
        'threshold_value': 3,
        'points_reward': 100,
    },
    {
        'name': 'Voix de la Communauté',
        'description': 'Donnez votre avis sur un quiz et votez pour les prochains thèmes.',
        'icon': 'message-square',
        'color': '#8b5cf6',
        'criteria_type': BadgeCriteriaType.FEEDBACK_COUNT,
        'threshold_value': 1,
        'points_reward': 25,
    },
    {
        'name': 'Légende IT HUB',
        'description': 'Atteignez 500 points d\'engagement et d\'excellence.',
        'icon': 'flame',
        'color': '#ec4899',
        'criteria_type': BadgeCriteriaType.POINTS_REACHED,
        'threshold_value': 500,
        'points_reward': 150,
    },
]


def ensure_default_badges() -> None:
    """Seed starter unlockable badges once if none have been initialized yet."""
    settings_obj = PlatformSettings.get_solo()
    if settings_obj.default_badges_seeded:
        return
    if Badge.objects.exists():
        settings_obj.default_badges_seeded = True
        settings_obj.save(update_fields=['default_badges_seeded', 'updated_at'])
        return
    with transaction.atomic():
        for badge_data in DEFAULT_STARTER_BADGES:
            Badge.objects.get_or_create(name=badge_data['name'], defaults=badge_data)
        settings_obj.default_badges_seeded = True
        settings_obj.save(update_fields=['default_badges_seeded', 'updated_at'])


def compute_user_metrics(user: User) -> dict:
    """Compute live activity counters used to evaluate badge thresholds."""
    user.refresh_from_db(fields=['points'])
    return {
        BadgeCriteriaType.ATTEMPTS_COUNT: Attempt.objects.filter(user=user).count(),
        BadgeCriteriaType.QUIZZES_PASSED: Attempt.objects.filter(user=user, passed=True).values('quiz_id').distinct().count(),
        BadgeCriteriaType.CERTIFICATIONS_COUNT: Certification.objects.filter(user=user).count(),
        BadgeCriteriaType.POINTS_REACHED: int(user.points or 0),
        BadgeCriteriaType.PERFECT_SCORE: Attempt.objects.filter(user=user, score=100).count(),
        BadgeCriteriaType.FEEDBACK_COUNT: QuizFeedback.objects.filter(user=user).count(),
        BadgeCriteriaType.VOTES_COUNT: ThemeVote.objects.filter(user=user).count(),
    }


def award_points(user: User, points: int, reason: str, category: str, reference_id: str | None = None) -> int:
    if points <= 0:
        return 0
    User.objects.filter(pk=user.pk).update(points=F('points') + points)
    PointTransaction.objects.create(
        user=user,
        points=points,
        reason=reason,
        category=category,
        reference_id=reference_id,
    )
    user.refresh_from_db(fields=['points'])
    return points


def evaluate_and_unlock_badges(user: User) -> list[Badge]:
    """Evaluate all active badges for a user and unlock newly earned ones."""
    ensure_default_badges()
    unlocked_badges: list[Badge] = []

    # Loop up to 3 passes in case unlocking a badge grants points that trigger a points_reached badge
    for _ in range(3):
        unlocked_ids = set(UserBadge.objects.filter(user=user).values_list('badge_id', flat=True))
        candidate_badges = Badge.objects.filter(is_active=True).exclude(id__in=unlocked_ids)
        if not candidate_badges.exists():
            break

        metrics = compute_user_metrics(user)
        newly_unlocked_this_pass = []
        for badge in candidate_badges:
            current_value = metrics.get(badge.criteria_type, 0)
            if current_value >= badge.threshold_value:
                _, created = UserBadge.objects.get_or_create(user=user, badge=badge)
                if created:
                    newly_unlocked_this_pass.append(badge)
                    if badge.points_reward > 0:
                        award_points(
                            user,
                            badge.points_reward,
                            f"Badge débloqué : {badge.name}",
                            'badge_unlock',
                            str(badge.id),
                        )

        if not newly_unlocked_this_pass:
            break
        unlocked_badges.extend(newly_unlocked_this_pass)

    return unlocked_badges


def process_quiz_attempt_rewards(user: User, quiz, attempt: Attempt, certification_created: bool) -> dict:
    """Award points for a completed quiz attempt and unlock eligible badges."""
    earned = 0
    breakdown = []

    # +10 pts per completed quiz attempt
    earned += award_points(user, 10, f"Participation au quiz : {quiz.title}", 'quiz_attempt', str(attempt.id))
    breakdown.append({'label': 'Participation au quiz', 'points': 10})

    # +30 pts first time passing this quiz
    if attempt.passed:
        previously_passed = Attempt.objects.filter(user=user, quiz=quiz, passed=True).exclude(pk=attempt.pk).exists()
        if not previously_passed:
            earned += award_points(user, 30, f"Quiz réussi : {quiz.title}", 'quiz_passed', str(quiz.id))
            breakdown.append({'label': 'Première réussite sur ce quiz', 'points': 30})

    # +50 pts when unlocking a new certification
    if certification_created:
        earned += award_points(user, 50, f"Certification obtenue : {quiz.title}", 'certification', str(quiz.id))
        breakdown.append({'label': 'Certification officielle', 'points': 50})

    # +20 pts bonus on first 100% score for this quiz
    if attempt.score == 100:
        previous_perfect = Attempt.objects.filter(user=user, quiz=quiz, score=100).exclude(pk=attempt.pk).exists()
        if not previous_perfect:
            earned += award_points(user, 20, f"Score parfait (100%) : {quiz.title}", 'perfect_score', str(quiz.id))
            breakdown.append({'label': 'Bonus score parfait 100%', 'points': 20})

    unlocked_badges = evaluate_and_unlock_badges(user)
    badge_points = sum(b.points_reward for b in unlocked_badges)
    total_earned = earned + badge_points

    user.refresh_from_db(fields=['points'])
    return {
        'points_earned': total_earned,
        'total_points': int(user.points or 0),
        'rewards_breakdown': breakdown,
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
    }
