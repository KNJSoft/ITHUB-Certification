from datetime import timedelta
from django.db import transaction
from django.db.models import Count, F, Sum
from django.utils import timezone

from .models import (
    Attempt,
    Badge,
    BadgeCriteriaType,
    Certification,
    PlatformSettings,
    PointTransaction,
    QuizFeedback,
    QuizSession,
    ThemeOption,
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


def _longest_streak(flags: list[bool]) -> int:
    best = 0
    current = 0
    for ok in flags:
        if ok:
            current += 1
            if current > best:
                best = current
        else:
            current = 0
    return best


def _longest_day_streak(days_sorted: list) -> int:
    if not days_sorted:
        return 0
    best = 1
    current = 1
    for idx in range(1, len(days_sorted)):
        if days_sorted[idx] - days_sorted[idx - 1] == timedelta(days=1):
            current += 1
            if current > best:
                best = current
        else:
            current = 1
    return best


def _match_category(cat_value: str | None, keywords: tuple[str, ...]) -> bool:
    norm = (cat_value or '').strip().lower()
    return any(kw in norm for kw in keywords)


def compute_user_metrics(user: User) -> dict:
    """Compute live activity counters used to evaluate all 58 challenge badge thresholds."""
    user.refresh_from_db(
        fields=[
            'points',
            'first_name',
            'last_name',
            'is_verified',
            'country',
            'country_confirmed',
            'phone_number',
            'profile_image',
            'created_at',
        ]
    )

    attempts = list(
        Attempt.objects.filter(user=user)
        .select_related('quiz')
        .order_by('attempt_date')
    )
    sessions = list(
        QuizSession.objects.filter(user=user, is_completed=True, completed_at__isnull=False)
        .select_related('quiz')
        .order_by('completed_at')
    )
    certs = list(Certification.objects.filter(user=user).select_related('quiz'))
    feedbacks = list(QuizFeedback.objects.filter(user=user))
    votes = list(ThemeVote.objects.filter(user=user).select_related('poll', 'option'))
    tx_rows = list(PointTransaction.objects.filter(user=user).values('category', 'points'))
    unlocked_badges_cnt = UserBadge.objects.filter(user=user).count()

    # Group attempts chronologically by quiz_id for first-try, comeback, and passed quiz checks
    attempts_by_quiz: dict[str, list[Attempt]] = {}
    for att in attempts:
        attempts_by_quiz.setdefault(str(att.quiz_id), []).append(att)

    passed_quiz_map: dict[str, Attempt] = {}
    first_try_passes = 0
    first_try_perfect = 0
    comeback_passes = 0

    for qid, q_attempts in attempts_by_quiz.items():
        first_att = q_attempts[0]
        if first_att.passed:
            first_try_passes += 1
        if int(first_att.score or 0) == 100:
            first_try_perfect += 1

        had_fail_before_pass = False
        failed_seen = False
        for a in q_attempts:
            if a.passed:
                if qid not in passed_quiz_map:
                    passed_quiz_map[qid] = a
                if failed_seen:
                    had_fail_before_pass = True
            else:
                failed_seen = True
        if had_fail_before_pass:
            comeback_passes += 1

    # Match completed sessions with passing attempts to compute speedrun / lightning / clutch passes
    sessions_by_quiz: dict[str, list[QuizSession]] = {}
    for sess in sessions:
        sessions_by_quiz.setdefault(str(sess.quiz_id), []).append(sess)

    speedrun_quizzes = set()
    lightning_quizzes = set()
    clutch_quizzes = set()

    for att in attempts:
        if not att.passed or not att.quiz:
            continue
        qid = str(att.quiz_id)
        quiz_sessions = sessions_by_quiz.get(qid, [])
        if not quiz_sessions:
            continue
        best_session = min(
            quiz_sessions,
            key=lambda s: abs((s.completed_at - att.attempt_date).total_seconds()),
        )
        if abs((best_session.completed_at - att.attempt_date).total_seconds()) > 180:
            continue
        elapsed_sec = (best_session.completed_at - best_session.started_at).total_seconds()
        total_allowed_sec = max(60, int(att.quiz.timer_minutes or 30) * 60)
        if elapsed_sec > 0:
            if elapsed_sec <= total_allowed_sec * 0.5:
                speedrun_quizzes.add(qid)
            if elapsed_sec <= 300:
                lightning_quizzes.add(qid)
            remaining_sec = total_allowed_sec - elapsed_sec
            if 0 <= remaining_sec <= 120:
                clutch_quizzes.add(qid)

    # Active calendar days across attempts, feedback, and theme votes
    active_days = set()
    early_bird_attempts = 0
    night_owl_attempts = 0
    weekend_attempts = 0
    questions_answered_total = 0

    for att in attempts:
        if isinstance(att.answers, dict):
            questions_answered_total += len(att.answers)
        local_dt = timezone.localtime(att.attempt_date)
        active_days.add(local_dt.date())
        if 5 <= local_dt.hour < 9:
            early_bird_attempts += 1
        if local_dt.hour >= 22 or local_dt.hour < 4:
            night_owl_attempts += 1
        if local_dt.weekday() >= 5:
            weekend_attempts += 1

    for fb in feedbacks:
        active_days.add(timezone.localtime(fb.created_at).date())
    for v in votes:
        active_days.add(timezone.localtime(v.created_at).date())

    daily_streak = _longest_day_streak(sorted(active_days))

    # Winning poll votes (option voted by user is tied for max votes in its poll)
    winning_poll_votes = 0
    if votes:
        poll_ids = list({v.poll_id for v in votes})
        poll_max_votes: dict[str, int] = {}
        option_vote_counts: dict[str, int] = {}
        for opt in ThemeOption.objects.filter(poll_id__in=poll_ids).annotate(v_cnt=Count('votes')):
            cnt = int(getattr(opt, 'v_cnt', 0) or 0)
            pid = str(opt.poll_id)
            option_vote_counts[str(opt.id)] = cnt
            if cnt > poll_max_votes.get(pid, 0):
                poll_max_votes[pid] = cnt
        for v in votes:
            max_v = poll_max_votes.get(str(v.poll_id), 0)
            if max_v > 0 and option_vote_counts.get(str(v.option_id), 0) >= max_v:
                winning_poll_votes += 1

    # Distinct passed quizzes per difficulty, tech domain, trainer, and score margin
    passed_quizzes = [a.quiz for a in passed_quiz_map.values() if a.quiz is not None]
    margin_20_quizzes = {
        str(a.quiz_id)
        for a in attempts
        if a.passed and a.quiz and int(a.score or 0) >= min(100, int(a.quiz.min_score_percentage or 80) + 20)
    }

    categories_explored = {
        (a.quiz.category or '').strip().lower()
        for a in attempts
        if a.quiz and (a.quiz.category or '').strip()
    }
    categories_certified = {
        (c.quiz.category or '').strip().lower()
        for c in certs
        if c.quiz and (c.quiz.category or '').strip()
    }
    unique_trainers_passed = {
        (q.trainer_name or '').strip().lower()
        for q in passed_quizzes
        if (q.trainer_name or '').strip()
    }

    # Leaderboard positions (students only)
    is_top_10_global = 0
    is_top_3_global = 0
    is_top_3_country = 0
    is_country_champion = 0

    if getattr(user, 'role', None) == 'student' and user.is_active:
        ranked_students = list(
            User.objects.filter(role='student', is_active=True)
            .annotate(cert_cnt=Count('certifications', distinct=True))
            .order_by('-points', '-cert_cnt', 'created_at')
            .values_list('id', 'country')
        )
        user_id_str = str(user.id)
        user_country_norm = (user.country or '').strip().lower()
        global_rank = next((idx for idx, (uid, _) in enumerate(ranked_students, 1) if str(uid) == user_id_str), None)
        if global_rank is not None:
            if global_rank <= 10:
                is_top_10_global = 1
            if global_rank <= 3:
                is_top_3_global = 1
        if user_country_norm:
            country_list = [uid for uid, ctry in ranked_students if (ctry or '').strip().lower() == user_country_norm]
            country_rank = next((idx for idx, uid in enumerate(country_list, 1) if str(uid) == user_id_str), None)
            if country_rank is not None:
                if country_rank <= 3:
                    is_top_3_country = 1
                if country_rank == 1:
                    is_country_champion = 1

    # Points breakdown
    quiz_point_cats = {'quiz_attempt', 'quiz_passed', 'perfect_score', 'certification'}
    bonus_point_cats = {'feedback', 'theme_vote', 'badge_unlock', 'manual'}
    quiz_points_reached = sum(int(r['points'] or 0) for r in tx_rows if r['category'] in quiz_point_cats)
    bonus_points_reached = sum(int(r['points'] or 0) for r in tx_rows if r['category'] in bonus_point_cats)

    # Profile completion (6 milestones -> 0..100%)
    has_photo = 1 if bool(user.profile_image) else 0
    has_country = 1 if bool(user.country_confirmed and (user.country or '').strip()) else 0
    profile_checks = [
        bool((user.first_name or '').strip()),
        bool((user.last_name or '').strip()),
        bool(user.is_verified),
        bool(has_country),
        bool((user.phone_number or '').strip()),
        bool(has_photo),
    ]
    profile_completed_pct = round((sum(1 for ok in profile_checks if ok) / len(profile_checks)) * 100)

    attempts_total = len(attempts)
    passed_attempts_total = sum(1 for a in attempts if a.passed)
    pass_rate_pct = round((passed_attempts_total / attempts_total) * 100) if attempts_total else 0
    seniority_days = max(0, (timezone.now() - user.created_at).days) if user.created_at else 0

    return {
        # 1. Évaluations & Parcours
        BadgeCriteriaType.ATTEMPTS_COUNT: attempts_total,
        BadgeCriteriaType.UNIQUE_QUIZZES_ATTEMPTED: len(attempts_by_quiz),
        BadgeCriteriaType.QUIZZES_PASSED: len(passed_quiz_map),
        BadgeCriteriaType.CERTIFICATIONS_COUNT: len(certs),
        BadgeCriteriaType.QUIZ_SESSIONS_COMPLETED: len(sessions),
        BadgeCriteriaType.QUESTIONS_ANSWERED_TOTAL: questions_answered_total,
        BadgeCriteriaType.FIRST_TRY_PASSES: first_try_passes,
        BadgeCriteriaType.COMEBACK_PASSES: comeback_passes,
        BadgeCriteriaType.MAX_SCORE_REACHED: max((int(a.score or 0) for a in attempts), default=0),

        # 2. Précision & Excellence
        BadgeCriteriaType.PERFECT_SCORE: sum(1 for a in attempts if int(a.score or 0) == 100),
        BadgeCriteriaType.FIRST_TRY_PERFECT: first_try_perfect,
        BadgeCriteriaType.SCORE_90_PLUS: sum(1 for a in attempts if int(a.score or 0) >= 90),
        BadgeCriteriaType.SCORE_80_PLUS: sum(1 for a in attempts if int(a.score or 0) >= 80),
        BadgeCriteriaType.WIN_STREAK: _longest_streak([bool(a.passed) for a in attempts]),
        BadgeCriteriaType.PERFECT_STREAK: _longest_streak([int(a.score or 0) == 100 for a in attempts]),
        BadgeCriteriaType.PASS_RATE_PCT: pass_rate_pct,

        # 3. Difficulté & Chrono
        BadgeCriteriaType.EASY_QUIZZES_PASSED: sum(1 for q in passed_quizzes if (q.difficulty or '').lower() == 'easy'),
        BadgeCriteriaType.MEDIUM_QUIZZES_PASSED: sum(1 for q in passed_quizzes if (q.difficulty or '').lower() == 'medium'),
        BadgeCriteriaType.HARD_QUIZZES_PASSED: sum(1 for q in passed_quizzes if (q.difficulty or '').lower() == 'hard'),
        BadgeCriteriaType.HARD_PERFECT_SCORES: sum(
            1 for a in attempts if int(a.score or 0) == 100 and a.quiz and (a.quiz.difficulty or '').lower() == 'hard'
        ),
        BadgeCriteriaType.SPEEDRUN_PASSES: len(speedrun_quizzes),
        BadgeCriteriaType.LIGHTNING_PASSES: len(lightning_quizzes),
        BadgeCriteriaType.CLUTCH_PASSES: len(clutch_quizzes),
        BadgeCriteriaType.MARGIN_20_PASSES: len(margin_20_quizzes),

        # 4. Spécialisations Tech
        BadgeCriteriaType.CATEGORIES_EXPLORED: len(categories_explored),
        BadgeCriteriaType.CATEGORIES_CERTIFIED: len(categories_certified),
        BadgeCriteriaType.CAT_CLOUD_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('cloud',))),
        BadgeCriteriaType.CAT_DEVOPS_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('devops',))),
        BadgeCriteriaType.CAT_SECURITY_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('security', 'cyber', 'sécur'))),
        BadgeCriteriaType.CAT_BACKEND_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('backend',))),
        BadgeCriteriaType.CAT_FRONTEND_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('frontend',))),
        BadgeCriteriaType.CAT_DATA_AI_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('data', 'ai', 'ia', 'machine learning'))),
        BadgeCriteriaType.CAT_MOBILE_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('mobile',))),
        BadgeCriteriaType.CAT_DATABASE_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('database', 'sql', 'base'))),
        BadgeCriteriaType.CAT_NETWORK_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('network', 'réseau', 'reseau'))),
        BadgeCriteriaType.CAT_EMERGING_PASSED: sum(1 for q in passed_quizzes if _match_category(q.category, ('blockchain', 'iot'))),

        # 5. Régularité & Rythme
        BadgeCriteriaType.ACTIVE_DAYS_COUNT: len(active_days),
        BadgeCriteriaType.DAILY_STREAK: daily_streak,
        BadgeCriteriaType.EARLY_BIRD_ATTEMPTS: early_bird_attempts,
        BadgeCriteriaType.NIGHT_OWL_ATTEMPTS: night_owl_attempts,
        BadgeCriteriaType.WEEKEND_ATTEMPTS: weekend_attempts,
        BadgeCriteriaType.ACCOUNT_SENIORITY_DAYS: seniority_days,

        # 6. Communauté & Contribution
        BadgeCriteriaType.FEEDBACK_COUNT: len(feedbacks),
        BadgeCriteriaType.DETAILED_FEEDBACK_COUNT: sum(1 for fb in feedbacks if len((fb.comment or '').strip()) >= 30),
        BadgeCriteriaType.FIVE_STAR_REVIEWS_GIVEN: sum(1 for fb in feedbacks if int(fb.rating or 0) == 5),
        BadgeCriteriaType.VOTES_COUNT: len(votes),
        BadgeCriteriaType.WINNING_POLL_VOTES: winning_poll_votes,
        BadgeCriteriaType.COMMUNITY_ACTIONS_TOTAL: len(feedbacks) + len(votes),
        BadgeCriteriaType.UNIQUE_TRAINERS_PASSED: len(unique_trainers_passed),

        # 7. Classement & Prestige
        BadgeCriteriaType.POINTS_REACHED: int(user.points or 0),
        BadgeCriteriaType.QUIZ_POINTS_REACHED: quiz_points_reached,
        BadgeCriteriaType.BONUS_POINTS_REACHED: bonus_points_reached,
        BadgeCriteriaType.BADGES_UNLOCKED_COUNT: unlocked_badges_cnt,
        BadgeCriteriaType.IS_TOP_10_GLOBAL: is_top_10_global,
        BadgeCriteriaType.IS_TOP_3_GLOBAL: is_top_3_global,
        BadgeCriteriaType.IS_TOP_3_COUNTRY: is_top_3_country,
        BadgeCriteriaType.IS_COUNTRY_CHAMPION: is_country_champion,

        # 8. Profil & Identité
        BadgeCriteriaType.PROFILE_COMPLETED_PCT: profile_completed_pct,
        BadgeCriteriaType.HAS_PROFILE_PHOTO: has_photo,
        BadgeCriteriaType.HAS_CONFIRMED_COUNTRY: has_country,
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
