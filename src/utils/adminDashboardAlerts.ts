import { AdminStats, Quiz, ThemePollItem } from '../api/types';

export interface AdminAlertItem {
  id: string;
  severity: 'warning' | 'info';
  title: string;
  detail: string;
  to: string;
  actionLabel: string;
}

export function buildAdminAlerts(
  stats: AdminStats | null,
  quizzes: Quiz[] = [],
  polls: ThemePollItem[] = [],
  now: Date = new Date(),
): AdminAlertItem[] {
  const alerts: AdminAlertItem[] = [];
  const nowMs = now.getTime();

  // 1. Quizzes expiring within 72 hours (while still active)
  const expiringSoon = quizzes.filter((q) => {
    if (!q.is_active || !q.expiration_date) return false;
    const expMs = new Date(q.expiration_date).getTime();
    return Number.isFinite(expMs) && expMs > nowMs && expMs - nowMs <= 72 * 60 * 60 * 1000;
  });
  if (expiringSoon.length > 0) {
    alerts.push({
      id: 'quizzes-expiring-soon',
      severity: 'warning',
      title: `${expiringSoon.length} quiz expire${expiringSoon.length > 1 ? 'nt' : ''} bientôt`,
      detail: expiringSoon[0].title,
      to: '/admin/quizzes',
      actionLabel: 'Vérifier',
    });
  }

  // 2. Active Meet topic polls closing within 72 hours
  const closingPolls = polls.filter((p) => {
    if (!p.is_open || !p.expiration_date) return false;
    const expMs = new Date(p.expiration_date).getTime();
    return Number.isFinite(expMs) && expMs > nowMs && expMs - nowMs <= 72 * 60 * 60 * 1000;
  });
  if (closingPolls.length > 0) {
    alerts.push({
      id: 'polls-closing-soon',
      severity: 'warning',
      title: `${closingPolls.length} vote de thème se clôture bientôt`,
      detail: `${closingPolls[0].title} (${closingPolls[0].total_votes} votes)`,
      to: '/admin/community',
      actionLabel: 'Voir le vote',
    });
  } else if ((stats?.active_polls_count ?? 0) === 0) {
    alerts.push({
      id: 'no-active-poll',
      severity: 'info',
      title: 'Aucun vote de thème ouvert',
      detail: 'Proposez au moins 2 thèmes pour préparer le prochain Meet.',
      to: '/admin/community',
      actionLabel: 'Créer un vote',
    });
  }

  // 3. Quizzes with low pass rate (< 50% with >= 3 attempts)
  const lowPassQuizzes = (stats?.quiz_performance || []).filter(
    (q) => q.attempts_count >= 3 && q.pass_rate < 50,
  );
  if (lowPassQuizzes.length > 0) {
    const worst = lowPassQuizzes[0];
    alerts.push({
      id: 'low-pass-rate',
      severity: 'warning',
      title: `Taux de réussite bas (${worst.pass_rate}%)`,
      detail: `${worst.title} · ${worst.attempts_count} tentatives`,
      to: '/admin/quizzes',
      actionLabel: 'Ajuster',
    });
  }

  // 4. Low student feedback score (< 3.5/5)
  const avgRating = stats?.feedback_summary?.average_rating;
  const totalReviews = stats?.feedback_summary?.total_reviews ?? 0;
  if (typeof avgRating === 'number' && totalReviews > 0 && avgRating < 3.5) {
    alerts.push({
      id: 'low-feedback',
      severity: 'warning',
      title: `Satisfaction à surveiller (${avgRating}/5)`,
      detail: `Consultez les ${totalReviews} avis laissés par les étudiants.`,
      to: '/admin/community',
      actionLabel: 'Lire les avis',
    });
  }

  // Fallback informative operational item if everything is healthy
  if (alerts.length === 0) {
    alerts.push({
      id: 'all-nominal',
      severity: 'info',
      title: 'Plateforme opérationnelle',
      detail: `${stats?.active_quizzes ?? 0} quiz actifs et ${stats?.badges_summary?.active_badges ?? 0} badges débloquables.`,
      to: '/admin/badges',
      actionLabel: 'Gérer les badges',
    });
  }

  return alerts.slice(0, 3);
}
