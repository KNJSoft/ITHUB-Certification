import { AttemptHistoryItem, BadgeCriteriaType, ThemeOptionItem } from '../api/types';

export const BADGE_CRITERIA_LABELS: Record<BadgeCriteriaType, string> = {
  attempts_count: 'Tentatives complétées',
  quizzes_passed: 'Quiz réussis',
  certifications_count: 'Certifications obtenues',
  points_reached: 'Points cumulés',
  perfect_score: 'Scores parfaits (100%)',
  feedback_count: 'Avis sur les quiz',
  votes_count: 'Votes sur les thèmes',
};

export function formatBadgeRule(criteriaType: BadgeCriteriaType, threshold: number): string {
  const safeThreshold = Math.max(1, threshold);
  switch (criteriaType) {
    case 'attempts_count':
      return `${safeThreshold} tentative${safeThreshold > 1 ? 's' : ''} de quiz`;
    case 'quizzes_passed':
      return `${safeThreshold} quiz réussi${safeThreshold > 1 ? 's' : ''}`;
    case 'certifications_count':
      return `${safeThreshold} certification${safeThreshold > 1 ? 's' : ''}`;
    case 'points_reached':
      return `${safeThreshold} points cumulés`;
    case 'perfect_score':
      return `${safeThreshold} score${safeThreshold > 1 ? 's' : ''} parfait${safeThreshold > 1 ? 's' : ''} (100%)`;
    case 'feedback_count':
      return `${safeThreshold} avis publié${safeThreshold > 1 ? 's' : ''}`;
    case 'votes_count':
      return `${safeThreshold} vote${safeThreshold > 1 ? 's' : ''} communautaire${safeThreshold > 1 ? 's' : ''}`;
    default:
      return `${safeThreshold} objectif(s)`;
  }
}

export function validateThemePollInput(input: {
  title: string;
  expirationDate: string;
  options: Array<Pick<ThemeOptionItem, 'title' | 'description'>>;
}): string | null {
  if (!input.title.trim()) {
    return 'Veuillez renseigner le titre du sondage de thèmes.';
  }
  if (!input.expirationDate) {
    return "Veuillez définir une date d'expiration pour le vote.";
  }
  const parsedDate = new Date(input.expirationDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return "La date d'expiration saisie est invalide.";
  }
  const nonEmptyOptions = input.options
    .map((o) => o.title.trim())
    .filter(Boolean);
  if (nonEmptyOptions.length < 2) {
    return 'Un vote doit contenir au minimum 2 thèmes proposés.';
  }
  const uniqueLower = new Set(nonEmptyOptions.map((t) => t.toLowerCase()));
  if (uniqueLower.size < 2) {
    return 'Veuillez proposer au moins 2 thèmes distincts.';
  }
  return null;
}

export interface ChartPoint {
  x: number;
  y: number;
  value: number;
  label: string;
}

export interface SvgLinePathResult {
  points: ChartPoint[];
  linePath: string;
  areaPath: string;
  maxValue: number;
}

export function buildSvgAreaSeries(
  items: Array<{ label: string; value: number }>,
  width: number,
  height: number,
  padding: { top: number; right: number; bottom: number; left: number },
  fixedMax?: number,
): SvgLinePathResult {
  const usableWidth = Math.max(10, width - padding.left - padding.right);
  const usableHeight = Math.max(10, height - padding.top - padding.bottom);
  const rawMax = Math.max(...items.map((i) => i.value), 0);
  const maxValue = fixedMax !== undefined ? Math.max(1, fixedMax) : Math.max(4, rawMax);

  if (items.length === 0) {
    return { points: [], linePath: '', areaPath: '', maxValue };
  }

  const points: ChartPoint[] = items.map((item, idx) => {
    const x =
      items.length === 1
        ? padding.left + usableWidth / 2
        : padding.left + (idx / (items.length - 1)) * usableWidth;
    const clamped = Math.max(0, Math.min(maxValue, item.value));
    const y = padding.top + usableHeight - (clamped / maxValue) * usableHeight;
    return {
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      value: item.value,
      label: item.label,
    };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const baselineY = Number((padding.top + usableHeight).toFixed(1));
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : '';

  return { points, linePath, areaPath, maxValue };
}

export function computeDonutArc(percentage: number, radius: number): {
  clampedPct: number;
  circumference: number;
  strokeDashoffset: number;
} {
  const clampedPct = Math.max(0, Math.min(100, percentage));
  const circumference = Number((2 * Math.PI * radius).toFixed(2));
  const strokeDashoffset = Number((circumference * (1 - clampedPct / 100)).toFixed(2));
  return { clampedPct, circumference, strokeDashoffset };
}

export function buildStudentScoreSeries(attempts: AttemptHistoryItem[], limit = 10): Array<{ label: string; value: number }> {
  if (!Array.isArray(attempts) || attempts.length === 0) return [];
  const chronological = [...attempts]
    .sort((a, b) => new Date(a.attempt_date).getTime() - new Date(b.attempt_date).getTime())
    .slice(-limit);

  return chronological.map((attempt, index) => {
    const shortTitle = attempt.quiz_title?.trim().split(' ').slice(0, 2).join(' ') || `Quiz ${index + 1}`;
    return {
      label: shortTitle,
      value: Math.round(attempt.score),
    };
  });
}

export function formatPollCountdown(expirationIso: string, nowMs: number = Date.now()): string {
  const target = new Date(expirationIso).getTime();
  if (Number.isNaN(target)) return 'Date inconnue';
  const diffMs = target - nowMs;
  if (diffMs <= 0) return 'Clôturé';
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days >= 1) {
    return `${days} j ${hours % 24} h restants`;
  }
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  if (hours >= 1) {
    return `${hours} h ${minutes} min restantes`;
  }
  return `${Math.max(1, minutes)} min restantes`;
}
