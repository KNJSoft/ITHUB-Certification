from django.db import transaction
from django.db.models import Count, F, Sum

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
                    already_credited = PointTransaction.objects.filter(
                        user=user,
                        category='badge_unlock',
                        reference_id=str(badge.id),
                    ).exists()
                    if badge.points_reward > 0 and not already_credited:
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


def sync_user_retroactive_rewards(user: User) -> dict:
    """Idempotently credit points and unlock badges for a user's historical activity."""
    ensure_default_badges()
    before_points = int(user.points or 0)

    with transaction.atomic():
        existing_keys = set(
            PointTransaction.objects.filter(user=user).values_list('category', 'reference_id')
        )
        new_transactions = []

        # 1. Completed quiz attempts (+10 pts each)
        for att in Attempt.objects.filter(user=user).select_related('quiz').order_by('attempt_date'):
            key = ('quiz_attempt', str(att.id))
            if key not in existing_keys:
                existing_keys.add(key)
                new_transactions.append(
                    PointTransaction(
                        user=user,
                        points=10,
                        reason=f"Participation au quiz : {att.quiz.title}",
                        category='quiz_attempt',
                        reference_id=str(att.id),
                    )
                )

        # 2. First passing attempt per quiz (+30 pts per distinct quiz)
        for att in Attempt.objects.filter(user=user, passed=True).select_related('quiz').order_by('attempt_date'):
            key = ('quiz_passed', str(att.quiz_id))
            if key not in existing_keys:
                existing_keys.add(key)
                new_transactions.append(
                    PointTransaction(
                        user=user,
                        points=30,
                        reason=f"Quiz réussi : {att.quiz.title}",
                        category='quiz_passed',
                        reference_id=str(att.quiz_id),
                    )
                )

        # 3. Certifications obtained (+50 pts per quiz certification)
        for cert in Certification.objects.filter(user=user).select_related('quiz').order_by('obtained_date'):
            key = ('certification', str(cert.quiz_id))
            if key not in existing_keys:
                existing_keys.add(key)
                new_transactions.append(
                    PointTransaction(
                        user=user,
                        points=50,
                        reason=f"Certification obtenue : {cert.quiz.title}",
                        category='certification',
                        reference_id=str(cert.quiz_id),
                    )
                )

        # 4. First 100% score per quiz (+20 pts)
        for att in Attempt.objects.filter(user=user, score=100).select_related('quiz').order_by('attempt_date'):
            key = ('perfect_score', str(att.quiz_id))
            if key not in existing_keys:
                existing_keys.add(key)
                new_transactions.append(
                    PointTransaction(
                        user=user,
                        points=20,
                        reason=f"Score parfait (100%) : {att.quiz.title}",
                        category='perfect_score',
                        reference_id=str(att.quiz_id),
                    )
                )

        # 5. Quiz feedback submitted (+15 pts per quiz)
        for fb in QuizFeedback.objects.filter(user=user).select_related('quiz'):
            key = ('feedback', str(fb.quiz_id))
            if key not in existing_keys:
                existing_keys.add(key)
                new_transactions.append(
                    PointTransaction(
                        user=user,
                        points=15,
                        reason=f"Avis partagé sur le quiz : {fb.quiz.title}",
                        category='feedback',
                        reference_id=str(fb.quiz_id),
                    )
                )

        # 6. Community theme votes (+10 pts per poll)
        for vote in ThemeVote.objects.filter(user=user).select_related('poll'):
            key = ('theme_vote', str(vote.poll_id))
            if key not in existing_keys:
                existing_keys.add(key)
                new_transactions.append(
                    PointTransaction(
                        user=user,
                        points=10,
                        reason=f"Vote de thème : {vote.poll.title}",
                        category='theme_vote',
                        reference_id=str(vote.poll_id),
                    )
                )

        # 7. Already-unlocked badges missing their point transaction
        for ub in UserBadge.objects.filter(user=user).select_related('badge'):
            if ub.badge.points_reward > 0:
                key = ('badge_unlock', str(ub.badge_id))
                if key not in existing_keys:
                    existing_keys.add(key)
                    new_transactions.append(
                        PointTransaction(
                            user=user,
                            points=ub.badge.points_reward,
                            reason=f"Badge débloqué : {ub.badge.name}",
                            category='badge_unlock',
                            reference_id=str(ub.badge_id),
                        )
                    )

        if new_transactions:
            PointTransaction.objects.bulk_create(new_transactions)

        tx_total = PointTransaction.objects.filter(user=user).aggregate(total=Sum('points'))['total'] or 0
        if int(user.points or 0) != tx_total:
            User.objects.filter(pk=user.pk).update(points=tx_total)
            user.points = tx_total

    newly_unlocked = evaluate_and_unlock_badges(user)
    tx_total_after = PointTransaction.objects.filter(user=user).aggregate(total=Sum('points'))['total'] or 0
    if int(user.points or 0) != tx_total_after:
        User.objects.filter(pk=user.pk).update(points=tx_total_after)
    user.refresh_from_db(fields=['points'])

    return {
        'points_added': max(0, int(user.points or 0) - before_points),
        'total_points': int(user.points or 0),
        'badges_unlocked': len(newly_unlocked),
    }


def ensure_user_points_synced(user: User) -> bool:
    """Fast O(1) check that runs retroactive sync only when a user has uncredited history or badges."""
    if not user or getattr(user, 'role', None) != 'student':
        return False

    attempts_cnt = Attempt.objects.filter(user=user).count()
    attempt_tx_cnt = PointTransaction.objects.filter(user=user, category='quiz_attempt').count()
    reward_badges_cnt = UserBadge.objects.filter(user=user, badge__points_reward__gt=0).count()
    badge_tx_cnt = PointTransaction.objects.filter(user=user, category='badge_unlock').count()

    needs_sync = (
        attempts_cnt > attempt_tx_cnt
        or reward_badges_cnt > badge_tx_cnt
        or (
            int(user.points or 0) == 0
            and (
                Certification.objects.filter(user=user).exists()
                or QuizFeedback.objects.filter(user=user).exists()
                or ThemeVote.objects.filter(user=user).exists()
            )
        )
    )
    if needs_sync:
        sync_user_retroactive_rewards(user)
        return True
    return False


def sync_all_students_retroactive_rewards(only_missing: bool = False) -> dict:
    """Synchronize retroactive points & badges across all student accounts."""
    ensure_default_badges()
    students = User.objects.filter(role='student')
    if only_missing:
        students = students.annotate(
            att_cnt=Count('attempts', distinct=True),
            cert_cnt=Count('certifications', distinct=True),
            ub_cnt=Count('user_badges', distinct=True),
        ).filter(points=0).exclude(att_cnt=0, cert_cnt=0, ub_cnt=0)

    processed = 0
    updated = 0
    total_points_added = 0
    total_badges_unlocked = 0

    for student in students:
        processed += 1
        res = sync_user_retroactive_rewards(student)
        if res['points_added'] > 0 or res['badges_unlocked'] > 0:
            updated += 1
            total_points_added += res['points_added']
            total_badges_unlocked += res['badges_unlocked']

    return {
        'students_processed': processed,
        'students_updated': updated,
        'points_added': total_points_added,
        'badges_unlocked': total_badges_unlocked,
    }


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
