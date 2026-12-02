import type { QuestionReviewItem, QuizDetail } from '../api/types';

export interface QuizDraft {
  answers: Record<string, string>;
  currentIdx: number;
  expiresAtMs: number;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export function buildQuizDraftKey(userId: string | undefined, quizId: string): string {
  return `ithub_quiz_draft_${userId || 'anon'}_${quizId}`;
}

export function readQuizDraft(storage: StorageLike | null | undefined, key: string): QuizDraft | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const answers = parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {};
    const currentIdx = typeof parsed.currentIdx === 'number' && parsed.currentIdx >= 0 ? parsed.currentIdx : 0;
    const expiresAtMs = typeof parsed.expiresAtMs === 'number' ? parsed.expiresAtMs : 0;
    return { answers, currentIdx, expiresAtMs };
  } catch {
    return null;
  }
}

export function writeQuizDraft(storage: StorageLike | null | undefined, key: string, draft: QuizDraft): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearQuizDraft(storage: StorageLike | null | undefined, key: string): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function resolveInitialQuizState(
  quiz: QuizDetail,
  draft: QuizDraft | null,
  nowMs: number = Date.now(),
): {
  answers: Record<string, string>;
  remainingSeconds: number;
  currentIdx: number;
  expiresAtMs: number;
} {
  const defaultSeconds = Math.max(60, (quiz.timer_minutes || 30) * 60);
  const questionsLen = quiz.questions?.length || 0;

  let remainingSeconds = defaultSeconds;
  let expiresAtMs = nowMs + defaultSeconds * 1000;

  if (quiz.session && typeof quiz.session.remaining_seconds === 'number') {
    remainingSeconds = Math.max(0, Math.floor(quiz.session.remaining_seconds));
    expiresAtMs = nowMs + remainingSeconds * 1000;
  } else if (draft && draft.expiresAtMs > nowMs) {
    remainingSeconds = Math.max(0, Math.ceil((draft.expiresAtMs - nowMs) / 1000));
    expiresAtMs = draft.expiresAtMs;
  }

  const serverAnswers = quiz.session?.saved_answers && typeof quiz.session.saved_answers === 'object'
    ? quiz.session.saved_answers
    : {};
  const draftAnswers = draft && (!draft.expiresAtMs || draft.expiresAtMs > nowMs - 60_000)
    ? draft.answers
    : {};

  const mergedAnswers = {
    ...serverAnswers,
    ...draftAnswers,
  };

  const maxIdx = Math.max(0, questionsLen - 1);
  const currentIdx = draft ? Math.min(Math.max(0, draft.currentIdx), maxIdx) : 0;

  return {
    answers: mergedAnswers,
    remainingSeconds,
    currentIdx,
    expiresAtMs,
  };
}

export function buildQuestionReview(
  quiz: Pick<QuizDetail, 'questions'> | null | undefined,
  answers: Record<string, string> = {},
  correctAnswersMap: Record<string, string> = {},
): QuestionReviewItem[] {
  if (!quiz?.questions?.length) return [];

  return [...quiz.questions]
    .sort((a, b) => a.order - b.order)
    .map((question) => {
      const selectedId = answers[question.id] ?? null;
      const correctId = correctAnswersMap[question.id] ?? null;
      const selectedOption = question.options.find((o) => o.id === selectedId) || null;
      const correctOption = question.options.find((o) => o.id === correctId) || null;

      return {
        question_id: question.id,
        order: question.order,
        text: question.text,
        selected_option_id: selectedId,
        selected_option_text: selectedOption?.text ?? null,
        correct_option_id: correctId,
        correct_option_text: correctOption?.text ?? null,
        is_correct: Boolean(selectedId && correctId && selectedId === correctId),
        options: question.options.map((opt) => ({ id: opt.id, text: opt.text })),
      };
    });
}

export function buildCertificateVerifyUrl(origin: string, certificationId: string): string {
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  return `${cleanOrigin}/verify/${encodeURIComponent(certificationId)}`;
}
