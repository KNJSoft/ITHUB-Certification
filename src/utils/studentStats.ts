import { AttemptHistoryItem, Certification, Quiz } from '../api/types';

export type QuizFilterMode = 'all' | 'available' | 'completed';

export function normalizeApiList<T>(data: T[] | { results?: (T | null)[] } | null | undefined): T[] {
  const rawList = Array.isArray(data) ? data : (data?.results ?? []);
  return rawList.filter((item): item is T => item !== null && item !== undefined);
}

export function isQuizExpired(expirationDate: string, now: Date = new Date()): boolean {
  if (!expirationDate) return false;
  return new Date(expirationDate).getTime() < now.getTime();
}

export function isQuizPassed(
  quiz: Pick<Quiz, 'id' | 'has_passed'>,
  certifications: Pick<Certification, 'quiz'>[] = [],
  attempts: Pick<AttemptHistoryItem, 'quiz' | 'passed'>[] = [],
): boolean {
  if (quiz.has_passed) return true;
  if (certifications.some((cert) => cert.quiz === quiz.id)) return true;
  return attempts.some((attempt) => attempt.quiz === quiz.id && attempt.passed);
}

export function getRemainingAttempts(
  quiz: Pick<Quiz, 'max_attempts' | 'attempts_count'>,
  passed: boolean,
): number {
  if (passed) return 0;
  return Math.max(0, quiz.max_attempts - (quiz.attempts_count || 0));
}

export function canStudentStartQuiz(
  quiz: Pick<Quiz, 'id' | 'is_active' | 'expiration_date' | 'max_attempts' | 'attempts_count' | 'has_passed'>,
  now: Date = new Date(),
  certifications: Pick<Certification, 'quiz'>[] = [],
  attempts: Pick<AttemptHistoryItem, 'quiz' | 'passed'>[] = [],
): boolean {
  const expired = !quiz.is_active || isQuizExpired(quiz.expiration_date, now);
  const passed = isQuizPassed(quiz, certifications, attempts);
  return !expired && !passed && getRemainingAttempts(quiz, passed) > 0;
}

export function computeStudentStats(
  quizzes: Quiz[],
  certifications: Certification[],
  now: Date = new Date(),
) {
  const availableCount = quizzes.filter((q) => {
    const expired = !q.is_active || isQuizExpired(q.expiration_date, now);
    const passed = isQuizPassed(q, certifications);
    return !expired && !passed && getRemainingAttempts(q, passed) > 0;
  }).length;
  const totalAttempts = quizzes.reduce((sum, q) => sum + (q.attempts_count || 0), 0);
  const certificationsCount = certifications.length;
  const attemptedQuizzesCount = quizzes.filter((q) => (q.attempts_count || 0) > 0).length;
  const certificationRate = quizzes.length > 0
    ? Math.round((certificationsCount / quizzes.length) * 100)
    : 0;

  return {
    totalQuizzes: quizzes.length,
    availableCount,
    totalAttempts,
    certificationsCount,
    attemptedQuizzesCount,
    certificationRate,
  };
}

export function filterStudentQuizzes(
  quizzes: Quiz[],
  query: string,
  mode: QuizFilterMode,
  now: Date = new Date(),
  certifications: Pick<Certification, 'quiz'>[] = [],
  attempts: Pick<AttemptHistoryItem, 'quiz' | 'passed'>[] = [],
): Quiz[] {
  const normalizedQuery = query.trim().toLowerCase();

  return quizzes.filter((quiz) => {
    const expired = !quiz.is_active || isQuizExpired(quiz.expiration_date, now);
    const passed = isQuizPassed(quiz, certifications, attempts);
    const remaining = getRemainingAttempts(quiz, passed);

    if (mode === 'available' && (expired || passed || remaining <= 0)) {
      return false;
    }
    if (mode === 'completed' && (quiz.attempts_count || 0) === 0 && !passed) {
      return false;
    }

    if (!normalizedQuery) return true;
    return (
      quiz.title.toLowerCase().includes(normalizedQuery) ||
      (quiz.category || '').toLowerCase().includes(normalizedQuery) ||
      (quiz.description || '').toLowerCase().includes(normalizedQuery)
    );
  });
}
