import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAdminAlerts } from './adminDashboardAlerts';
import { AdminStats, Quiz, ThemePollItem } from '../api/types';

const baseStats: AdminStats = {
  total_users: 120,
  total_quizzes: 6,
  active_quizzes: 4,
  total_attempts: 240,
  total_certifications: 180,
  success_rate: 75,
  users_growth: 10,
  quizzes_growth: 5,
  attempts_growth: 12,
  certifications_growth: 8,
  active_polls_count: 1,
  badges_summary: {
    total_badges: 5,
    active_badges: 5,
    total_unlocks: 90,
  },
  feedback_summary: {
    average_rating: 4.7,
    total_reviews: 20,
    distribution: { '5': 15, '4': 5 },
  },
  quiz_performance: [],
};

test('buildAdminAlerts detects expiring quizzes, closing polls, and low pass rates', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const quizzes: Partial<Quiz>[] = [
    {
      id: 'q1',
      title: 'Docker & Kubernetes',
      is_active: true,
      expiration_date: '2026-12-02T10:00:00Z',
    },
  ];
  const polls: Partial<ThemePollItem>[] = [
    {
      id: 'p1',
      title: 'Meet Décembre',
      is_open: true,
      total_votes: 18,
      expiration_date: '2026-12-02T18:00:00Z',
    },
  ];
  const stats: AdminStats = {
    ...baseStats,
    quiz_performance: [
      {
        id: 'q2',
        title: 'Sécurité JWT',
        category: 'Security',
        attempts_count: 10,
        passed_count: 3,
        certifications_count: 3,
        pass_rate: 30,
        is_active: true,
      },
    ],
  };

  const alerts = buildAdminAlerts(stats, quizzes as Quiz[], polls as ThemePollItem[], now);
  assert.equal(alerts.length, 3);
  assert.equal(alerts[0].id, 'quizzes-expiring-soon');
  assert.equal(alerts[1].id, 'polls-closing-soon');
  assert.equal(alerts[2].id, 'low-pass-rate');
});

test('buildAdminAlerts flags missing active poll when none are open', () => {
  const alerts = buildAdminAlerts({ ...baseStats, active_polls_count: 0 }, [], []);
  assert.equal(alerts[0].id, 'no-active-poll');
});

test('buildAdminAlerts returns nominal status when no issues exist', () => {
  const alerts = buildAdminAlerts(baseStats, [], []);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].id, 'all-nominal');
});
