import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCertificateVerifyUrl,
  buildQuestionReview,
  buildQuizDraftKey,
  clearQuizDraft,
  readQuizDraft,
  resolveInitialQuizState,
  writeQuizDraft,
} from './quizSession.ts';
import type { QuizDetail } from '../api/types.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

const sampleQuiz: QuizDetail = {
  id: 'quiz-1',
  title: 'Python Data Science',
  description: 'Test',
  category: 'Data',
  difficulty: 'medium',
  trainer_name: 'Alfred',
  timer_minutes: 20,
  min_score_percentage: 70,
  max_attempts: 3,
  validity_hours: 48,
  is_active: true,
  expiration_date: '2029-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  questions: [
    {
      id: 'q1',
      text: 'Question 1',
      order: 1,
      options: [
        { id: 'o1', text: 'NumPy' },
        { id: 'o2', text: 'Flask' },
      ],
    },
    {
      id: 'q2',
      text: 'Question 2',
      order: 2,
      options: [
        { id: 'o3', text: 'summary()' },
        { id: 'o4', text: 'describe()' },
      ],
    },
  ],
};

test('draft storage round-trips and clears cleanly', () => {
  const storage = createMemoryStorage();
  const key = buildQuizDraftKey('u1', 'quiz-1');

  assert.equal(readQuizDraft(storage, key), null);
  writeQuizDraft(storage, key, { answers: { q1: 'o1' }, currentIdx: 1, expiresAtMs: 2_000_000 });
  assert.deepEqual(readQuizDraft(storage, key), {
    answers: { q1: 'o1' },
    currentIdx: 1,
    expiresAtMs: 2_000_000,
  });

  clearQuizDraft(storage, key);
  assert.equal(readQuizDraft(storage, key), null);
});

test('resolveInitialQuizState prefers server remaining_seconds and merges saved answers', () => {
  const now = 1_000_000;
  const quizWithSession: QuizDetail = {
    ...sampleQuiz,
    session: {
      id: 'sess-1',
      started_at: '2026-01-01T00:00:00Z',
      expires_at: '2026-01-01T00:20:00Z',
      remaining_seconds: 540,
      saved_answers: { q1: 'o1' },
    },
  };

  const state = resolveInitialQuizState(
    quizWithSession,
    { answers: { q2: 'o4' }, currentIdx: 1, expiresAtMs: now + 900_000 },
    now,
  );

  assert.equal(state.remainingSeconds, 540);
  assert.equal(state.currentIdx, 1);
  assert.deepEqual(state.answers, { q1: 'o1', q2: 'o4' });
});

test('buildQuestionReview computes per-question correctness and labels', () => {
  const review = buildQuestionReview(sampleQuiz, { q1: 'o1', q2: 'o3' }, { q1: 'o1', q2: 'o4' });

  assert.equal(review.length, 2);
  assert.equal(review[0].is_correct, true);
  assert.equal(review[0].selected_option_text, 'NumPy');
  assert.equal(review[1].is_correct, false);
  assert.equal(review[1].selected_option_text, 'summary()');
  assert.equal(review[1].correct_option_text, 'describe()');
});

test('buildCertificateVerifyUrl strips trailing slash and encodes id', () => {
  assert.equal(
    buildCertificateVerifyUrl('https://ithub-certification.vercel.app/', 'cert-123'),
    'https://ithub-certification.vercel.app/verify/cert-123',
  );
});
