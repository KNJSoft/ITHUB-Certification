import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canStudentStartQuiz,
  computeStudentStats,
  filterStudentQuizzes,
  getRemainingAttempts,
  isQuizPassed,
  normalizeApiList,
} from './studentStats';
import { Certification, Quiz } from '../api/types';

const now = new Date('2026-12-01T12:00:00Z');

const sampleQuizzes: Quiz[] = [
  {
    id: 'q1',
    title: 'Data Science Fundamentals',
    description: 'Intro to Python and Pandas',
    category: 'Data',
    difficulty: 'medium',
    trainer_name: 'Alfred Boyer',
    timer_minutes: 30,
    min_score_percentage: 80,
    max_attempts: 2,
    validity_hours: 24,
    is_active: true,
    expiration_date: '2026-12-10T12:00:00Z',
    created_at: '2026-11-20T10:00:00Z',
    attempts_count: 1,
    has_passed: true,
  },
  {
    id: 'q2',
    title: 'Cloud Architecture',
    description: 'AWS and Docker basics',
    category: 'Cloud',
    difficulty: 'hard',
    trainer_name: 'Claire Martin',
    timer_minutes: 45,
    min_score_percentage: 75,
    max_attempts: 2,
    validity_hours: 48,
    is_active: true,
    expiration_date: '2026-11-25T12:00:00Z',
    created_at: '2026-11-18T10:00:00Z',
    attempts_count: 0,
  },
  {
    id: 'q3',
    title: 'Linux Administration',
    description: 'Shell and systemd basics',
    category: 'Système',
    difficulty: 'easy',
    trainer_name: 'Claire Martin',
    timer_minutes: 25,
    min_score_percentage: 70,
    max_attempts: 2,
    validity_hours: 48,
    is_active: true,
    expiration_date: '2026-12-15T12:00:00Z',
    created_at: '2026-11-25T10:00:00Z',
    attempts_count: 1,
    has_passed: false,
  },
];

const sampleCerts: Certification[] = [
  {
    id: 'c1',
    quiz: 'q1',
    quiz_title: 'Data Science Fundamentals',
    obtained_date: '2026-12-01T10:00:00Z',
  },
];

test('normalizeApiList handles paginated objects and filters null entries', () => {
  const normalized = normalizeApiList({ results: [sampleQuizzes[0], null, sampleQuizzes[1]] });
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].id, 'q1');
});

test('computeStudentStats derives accurate counts and excludes passed quizzes from availableCount', () => {
  const stats = computeStudentStats(sampleQuizzes, sampleCerts, now);
  assert.equal(stats.totalQuizzes, 3);
  assert.equal(stats.availableCount, 1);
  assert.equal(stats.totalAttempts, 2);
  assert.equal(stats.certificationsCount, 1);
  assert.equal(stats.certificationRate, 33);
});

test('filterStudentQuizzes excludes already-passed quizzes from available mode even with remaining attempts', () => {
  const available = filterStudentQuizzes(sampleQuizzes, '', 'available', now, sampleCerts);
  assert.equal(available.length, 1);
  assert.equal(available[0].id, 'q3');
  assert.equal(filterStudentQuizzes(sampleQuizzes, '', 'completed', now, sampleCerts).length, 2);
  assert.equal(filterStudentQuizzes(sampleQuizzes, 'cloud', 'all', now, sampleCerts)[0].id, 'q2');
});

test('isQuizPassed and canStudentStartQuiz block retries once validated on first attempt', () => {
  const firstTryPassed = sampleQuizzes[0];
  assert.equal(isQuizPassed(firstTryPassed, []), true);
  assert.equal(getRemainingAttempts(firstTryPassed, true), 0);
  assert.equal(canStudentStartQuiz(firstTryPassed, now, []), false);

  const failedOnce = sampleQuizzes[2];
  assert.equal(isQuizPassed(failedOnce, []), false);
  assert.equal(getRemainingAttempts(failedOnce, false), 1);
  assert.equal(canStudentStartQuiz(failedOnce, now, []), true);
});
