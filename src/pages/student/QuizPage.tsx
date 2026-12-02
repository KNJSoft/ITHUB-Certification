import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { quizService } from '../../api/services';
import { QuizDetail } from '../../api/types';
import { useAuthStore } from '../../store/authStore';
import {
  buildQuizDraftKey,
  clearQuizDraft,
  readQuizDraft,
  resolveInitialQuizState,
  writeQuizDraft,
} from '../../utils/quizSession';
import { ChevronRight, ChevronLeft, Flag, Timer, ArrowLeft, Award, CheckCircle2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '../../lib/utils';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const QuizPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const userId = useAuthStore((state) => state.user?.id);

  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [timeLeft, setTimeLeft] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const [alreadyPassed, setAlreadyPassed] = useState(false);

  const submittedRef = useRef(false);
  const hydratedRef = useRef(false);
  const expiresAtMsRef = useRef(0);
  const answersRef = useRef<Record<string, string>>({});
  const quizRef = useRef<QuizDetail | null>(null);
  const lastSyncedJsonRef = useRef<string>('{}');

  answersRef.current = answers;
  quizRef.current = quiz;

  const draftKey = id ? buildQuizDraftKey(userId, id) : '';

  useEffect(() => {
    let active = true;
    hydratedRef.current = false;
    submittedRef.current = false;
    setAlreadyPassed(false);

    const fetchQuiz = async () => {
      try {
        const data: QuizDetail = await quizService.getQuizById(id!);
        if (!active) return;

        if (data.has_passed) {
          setQuiz(data);
          setAlreadyPassed(true);
          if (draftKey) {
            clearQuizDraft(window.localStorage, draftKey);
          }
          return;
        }

        const key = buildQuizDraftKey(userId, id!);
        const draft = readQuizDraft(window.localStorage, key);
        const initial = resolveInitialQuizState(data, draft, Date.now());

        expiresAtMsRef.current = initial.expiresAtMs;
        lastSyncedJsonRef.current = JSON.stringify(data.session?.saved_answers || {});

        setQuiz(data);
        setAnswers(initial.answers);
        setCurrentIdx(initial.currentIdx);
        setTimeLeft(initial.remainingSeconds);
        setHasStarted(true);
        hydratedRef.current = true;

        writeQuizDraft(window.localStorage, key, {
          answers: initial.answers,
          currentIdx: initial.currentIdx,
          expiresAtMs: initial.expiresAtMs,
        });
      } catch (err: any) {
        if (!active) return;
        setError(err.message || 'Erreur lors de la récupération du quiz');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchQuiz();
    return () => {
      active = false;
    };
  }, [draftKey, id, userId]);

  useEffect(() => {
    if (!hasStarted || !hydratedRef.current || !draftKey) return;
    writeQuizDraft(window.localStorage, draftKey, {
      answers,
      currentIdx,
      expiresAtMs: expiresAtMsRef.current,
    });
  }, [answers, currentIdx, draftKey, hasStarted]);

  useEffect(() => {
    if (!hasStarted || !hydratedRef.current || submitting || !id) return;
    const serialized = JSON.stringify(answers);
    if (serialized === lastSyncedJsonRef.current) return;

    const timeoutId = window.setTimeout(async () => {
      const saved = await quizService.saveSessionProgress(id, answers);
      if (saved) {
        lastSyncedJsonRef.current = serialized;
      }
    }, 800);

    return () => window.clearTimeout(timeoutId);
  }, [answers, hasStarted, id, submitting]);

  const handleSubmit = useCallback(async () => {
    if (submittedRef.current || !id) return;
    submittedRef.current = true;
    setSubmitting(true);
    const currentAnswers = answersRef.current;
    try {
      const result = await quizService.submitQuiz(id, currentAnswers);
      if (draftKey) {
        clearQuizDraft(window.localStorage, draftKey);
      }
      navigate(`/app/quiz/${id}/result`, {
        state: {
          result,
          quizId: id,
          quiz: quizRef.current,
          answers: currentAnswers,
        },
      });
    } catch (err: any) {
      submittedRef.current = false;
      setSubmitting(false);
      setError(err.message || 'Erreur lors de la soumission du quiz');
    }
  }, [draftKey, id, navigate]);

  useEffect(() => {
    if (!hasStarted || submitting) return;
    if (timeLeft <= 0) {
      handleSubmit();
      return;
    }
    const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft, hasStarted, submitting, handleSubmit]);

  const handleSelect = (optionId: string) => {
    const currentQuestion = quiz?.questions[currentIdx];
    if (!currentQuestion || submitting) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionId,
    }));
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6" aria-busy="true">
        <div className="h-20 bg-[#1e293b]/70 border border-[#334155]/60 rounded-2xl animate-pulse" />
        <div className="h-80 bg-[#1e293b]/70 border border-[#334155]/60 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (alreadyPassed && quiz) {
    return (
      <div className="max-w-lg mx-auto py-16">
        <div className="bg-[#1e293b]/85 border border-emerald-500/40 rounded-2xl p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 mx-auto flex items-center justify-center">
            <CheckCircle2 size={32} />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Évaluation déjà validée
            </p>
            <h1 className="text-xl font-bold text-[#f8fafc]">{quiz.title}</h1>
            <p className="text-sm text-[#94a3b8] leading-relaxed">
              Vous avez déjà réussi ce quiz et obtenu votre certification. Il n&apos;est plus autorisé de repasser cette évaluation.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/app/certifications')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] rounded-xl text-sm font-semibold text-white transition-colors"
            >
              <Award size={16} />
              <span>Voir mon certificat</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/app/dashboard')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0f172a] hover:bg-[#334155] border border-[#334155] rounded-xl text-sm font-semibold text-[#f8fafc] transition-colors"
            >
              <ArrowLeft size={16} />
              <span>Tableau de bord</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error || !quiz || !quiz.questions?.length) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-400 px-6 py-4 rounded-xl text-sm font-medium">
          {error || 'Quiz introuvable ou sans question.'}
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/dashboard')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1e293b] hover:bg-[#334155] border border-[#334155] rounded-xl text-sm font-semibold text-[#f8fafc] transition-colors"
        >
          <ArrowLeft size={16} />
          <span>Retour au tableau de bord</span>
        </button>
      </div>
    );
  }

  const formatTime = (seconds: number) => {
    const safe = Math.max(0, seconds);
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const currentQuestion = quiz.questions[currentIdx];
  const answeredCount = quiz.questions.filter((q) => answers[q.id] !== undefined).length;
  const progress = ((currentIdx + 1) / quiz.questions.length) * 100;
  const isAnswered = currentQuestion ? answers[currentQuestion.id] !== undefined : false;
  const isUrgent = timeLeft < 60;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Quiz Header */}
      <div className="bg-[#1e293b]/90 border border-[#334155] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky top-20 z-20 backdrop-blur-md">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
            <span className="font-mono tabular-nums font-semibold text-[#60a5fa]">
              Question {currentIdx + 1} sur {quiz.questions.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{answeredCount} répondu(s)</span>
          </div>
          <h1 className="text-base sm:text-lg font-bold text-[#f8fafc] truncate mt-0.5">
            {quiz.title}
          </h1>
        </div>

        <div
          aria-live="polite"
          className={cn(
            'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono tabular-nums font-bold text-sm sm:text-base self-start sm:self-auto shrink-0',
            isUrgent
              ? 'bg-red-500/10 border-red-500/40 text-red-400'
              : 'bg-[#0f172a] border-[#334155] text-[#f8fafc]',
          )}
        >
          <Timer size={16} className={isUrgent ? 'text-red-400' : 'text-[#2563eb]'} />
          <span>{formatTime(timeLeft)}</span>
          {isUrgent && <span className="text-xs font-sans font-semibold">Restant</span>}
        </div>
      </div>

      {/* Progress Bar + Direct Question Stepper */}
      <div className="space-y-3">
        <div className="h-1.5 bg-[#1e293b] rounded-full overflow-hidden">
          <div
            style={{ width: `${progress}%` }}
            className="h-full bg-[#2563eb] transition-all duration-200"
          />
        </div>

        <nav aria-label="Navigation des questions" className="flex flex-wrap gap-1.5">
          {quiz.questions.map((q, idx) => {
            const answered = answers[q.id] !== undefined;
            const current = idx === currentIdx;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                aria-label={`Aller à la question ${idx + 1}`}
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'w-8 h-8 rounded-lg font-mono tabular-nums text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]',
                  current
                    ? 'bg-[#2563eb] text-white'
                    : answered
                      ? 'bg-[#2563eb]/20 text-[#60a5fa] border border-[#2563eb]/40 hover:bg-[#2563eb]/30'
                      : 'bg-[#1e293b] text-[#94a3b8] border border-[#334155] hover:text-[#f8fafc]',
                )}
              >
                {idx + 1}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15 }}
          className="bg-[#1e293b]/70 border border-[#334155] rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <h2 className="text-lg sm:text-xl font-bold leading-relaxed text-[#f8fafc]">
            {currentQuestion.text}
          </h2>

          <div role="radiogroup" aria-label={currentQuestion.text} className="space-y-3">
            {currentQuestion.options.map((option, optIdx) => {
              const selected = answers[currentQuestion.id] === option.id;
              const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelect(option.id)}
                  className={cn(
                    'w-full text-left p-4 rounded-xl border transition-colors duration-150 flex items-center gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]',
                    selected
                      ? 'bg-[#2563eb]/15 border-[#2563eb] text-[#f8fafc]'
                      : 'bg-[#0f172a]/70 border-[#334155] text-[#cbd5e1] hover:border-[#475569] hover:bg-[#1e293b]',
                  )}
                >
                  <span
                    className={cn(
                      'w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 transition-colors',
                      selected
                        ? 'bg-[#2563eb] text-white'
                        : 'bg-[#1e293b] text-[#94a3b8] border border-[#334155]',
                    )}
                  >
                    {letter}
                  </span>
                  <span className="text-sm sm:text-base font-medium leading-snug">{option.text}</span>
                </button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          disabled={currentIdx === 0 || submitting}
          onClick={() => setCurrentIdx((prev) => prev - 1)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-[#94a3b8] bg-[#1e293b] border border-[#334155] hover:text-[#f8fafc] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <ChevronLeft size={16} />
          <span>Précédent</span>
        </button>

        {currentIdx === quiz.questions.length - 1 ? (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!isAnswered || submitting}
            className={cn(
              'inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap',
              isAnswered && !submitting
                ? 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white'
                : 'bg-[#334155] text-[#94a3b8] cursor-not-allowed',
            )}
          >
            <Flag size={16} />
            <span>{submitting ? 'Envoi en cours...' : 'Terminer le quiz'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCurrentIdx((prev) => prev + 1)}
            disabled={!isAnswered || submitting}
            className={cn(
              'inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap',
              isAnswered
                ? 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white'
                : 'bg-[#1e293b] border border-[#334155] text-[#64748b] cursor-not-allowed',
            )}
          >
            <span>Question suivante</span>
            <ChevronRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
};
