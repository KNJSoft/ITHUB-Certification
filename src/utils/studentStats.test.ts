import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStudentStats, filterStudentQuizzes, normalizeApiList } from './studentStats';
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

test('computeStudentStats derives accurate counts from quizzes and certifications', () => {
  const stats = computeStudentStats(sampleQuizzes, sampleCerts, now);
  assert.equal(stats.totalQuizzes, 2);
  assert.equal(stats.availableCount, 1);
  assert.equal(stats.totalAttempts, 1);
  assert.equal(stats.certificationsCount, 1);
  assert.equal(stats.certificationRate, 50);
});

test('filterStudentQuizzes filters by mode and search text', () => {
  assert.equal(filterStudentQuizzes(sampleQuizzes, '', 'available', now).length, 1);
  assert.equal(filterStudentQuizzes(sampleQuizzes, '', 'completed', now).length, 1);
  assert.equal(filterStudentQuizzes(sampleQuizzes, 'cloud', 'all', now)[0].id, 'q2');
});
