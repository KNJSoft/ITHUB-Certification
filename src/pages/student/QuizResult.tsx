import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, Link } from 'react-router-dom';
import {
  Award,
  XCircle,
  RefreshCw,
  Home,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { studentService } from '../../api/services';
import { AttemptSubmissionResult, QuestionReviewItem, QuizDetail } from '../../api/types';
import { buildQuestionReview } from '../../utils/quizSession';

type ReviewFilter = 'all' | 'incorrect';

interface ResultLocationState {
  result?: AttemptSubmissionResult;
  quizId?: string;
  quiz?: QuizDetail | null;
  answers?: Record<string, string>;
}

export const QuizResult: React.FC = () => {
  const location = useLocation();
  const state = (location.state || null) as ResultLocationState | null;
  const { id, attemptId } = useParams<{ id?: string; attemptId?: string }>();
  const navigate = useNavigate();

  const [fetchedResult, setFetchedResult] = useState<AttemptSubmissionResult | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(attemptId && !state?.result));
  const [error, setError] = useState('');
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  useEffect(() => {
    if (state?.result || !attemptId) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadAttempt = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await studentService.getAttemptById(attemptId);
        if (!active) return;
        setFetchedResult(data);
      } catch (err: any) {
        if (!active) return;
        setError(err.message || 'Impossible de charger la correction de cette tentative.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAttempt();
    return () => {
      active = false;
    };
  }, [attemptId, state?.result]);

  const result = state?.result || fetchedResult;

  const reviewItems: QuestionReviewItem[] = useMemo(() => {
    if (!result) return [];
    if (Array.isArray(result.question_review) && result.question_review.length > 0) {
      return result.question_review;
    }
    return buildQuestionReview(state?.quiz, state?.answers, result.correct_answers);
  }, [result, state?.answers, state?.quiz]);

  const incorrectCount = useMemo(
    () => reviewItems.filter((item) => !item.is_correct).length,
    [reviewItems],
  );

  const visibleReviewItems = useMemo(
    () => (reviewFilter === 'incorrect' ? reviewItems.filter((item) => !item.is_correct) : reviewItems),
    [reviewFilter, reviewItems],
  );

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-8 space-y-6" aria-busy="true">
        <div className="h-64 bg-[#1e293b]/70 border border-[#334155]/60 rounded-2xl animate-pulse" />
        <div className="h-56 bg-[#1e293b]/70 border border-[#334155]/60 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="max-w-md mx-auto py-20 text-center space-y-4">
        <p className="text-sm text-[#94a3b8]">
          {error || "Aucun résultat d'évaluation disponible."}
        </p>
        <Link
          to="/app/dashboard"
          className="inline-flex items-center gap-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
        >
          <Home size={16} />
          <span>Retour au tableau de bord</span>
        </Link>
      </div>
    );
  }

  const { attempt, correct_answers, remaining_attempts } = result;
  const { score, passed, quiz_title } = attempt;
  const quizId = id || state?.quizId || attempt.quiz;
  const totalQuestions = reviewItems.length || (correct_answers ? Object.keys(correct_answers).length : 0);
  const correctCount = reviewItems.filter((item) => item.is_correct).length;
  const precision = Math.round(score);

  return (
    <div className="max-w-3xl mx-auto py-4 sm:py-8 space-y-8">
      {attemptId && (
        <div>
          <Link
            to="/app/dashboard"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#94a3b8] hover:text-[#f8fafc] transition-colors"
          >
            <ArrowLeft size={15} />
            <span>Retour au tableau de bord</span>
          </Link>
        </div>
      )}

      {/* Summary Card */}
      <div className="bg-[#1e293b]/80 border border-[#334155] rounded-2xl overflow-hidden">
        <div className="p-8 sm:p-10 text-center border-b border-[#334155]">
          <div
            className={cn(
              'w-16 h-16 rounded-2xl mx-auto flex items-center justify-center mb-5 border',
              passed
                ? 'bg-[#2563eb]/15 border-[#2563eb]/40 text-[#60a5fa]'
                : 'bg-red-500/10 border-red-500/30 text-red-400',
            )}
          >
            {passed ? <Award size={32} /> : <XCircle size={32} />}
          </div>

          <p className="text-xs font-semibold text-[#94a3b8] mb-1">{quiz_title}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#f8fafc] tracking-tight">
            {passed ? 'Certification obtenue' : 'Score insuffisant'}
          </h1>
          <p className="text-sm text-[#94a3b8] mt-2 max-w-md mx-auto leading-relaxed">
            {passed
              ? 'Félicitations, vous avez validé cette évaluation. Votre attestation officielle est prête au téléchargement.'
              : remaining_attempts === 0
                ? 'Vous avez utilisé toutes vos tentatives autorisées pour cette évaluation.'
                : `Vous n'avez pas encore atteint le seuil requis. Il vous reste ${remaining_attempts} tentative(s).`}
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#0f172a] border border-[#334155]/80 rounded-xl p-4 text-center">
              <span className="text-xs text-[#94a3b8] block mb-1">Score final</span>
              <span className="text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#f8fafc]">
                {score} <span className="text-[#64748b] text-lg">/ 100</span>
              </span>
            </div>
            <div className="bg-[#0f172a] border border-[#334155]/80 rounded-xl p-4 text-center">
              <span className="text-xs text-[#94a3b8] block mb-1">
                {totalQuestions > 0
                  ? reviewItems.length > 0
                    ? `Bonnes réponses (${correctCount}/${totalQuestions})`
                    : `Précision (${totalQuestions} questions)`
                  : 'Précision'}
              </span>
              <span
                className={cn(
                  'text-2xl sm:text-3xl font-mono tabular-nums font-bold',
                  passed ? 'text-emerald-400' : 'text-red-400',
                )}
              >
                {precision}%
              </span>
            </div>
          </div>

          {passed ? (
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => navigate('/app/certifications')}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white py-3 px-5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Award size={16} />
                <span>Télécharger mon certificat</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/dashboard')}
                className="inline-flex items-center justify-center gap-2 bg-[#0f172a] hover:bg-[#1e293b] border border-[#334155] text-[#f8fafc] py-3 px-5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>Tableau de bord</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {remaining_attempts > 0 ? (
                <button
                  type="button"
                  onClick={() => navigate(`/app/quiz/${quizId}`)}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white py-3 px-5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <RefreshCw size={16} />
                  <span>Réessayer l&apos;évaluation</span>
                </button>
              ) : (
                <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl flex items-start gap-3 text-left">
                  <AlertCircle size={18} className="text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-red-400">Tentatives épuisées</p>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      Contactez un formateur si vous souhaitez demander une nouvelle session.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate('/app/dashboard')}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#0f172a] hover:bg-[#1e293b] border border-[#334155] text-[#94a3b8] hover:text-[#f8fafc] py-3 px-5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Home size={16} />
                <span>Retour au tableau de bord</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Detailed Question-by-Question Review */}
      {reviewItems.length > 0 && (
        <section aria-label="Correction détaillée" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1e293b]">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#f8fafc]">Correction détaillée</h2>
              <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
                Comparez vos réponses avec la solution attendue pour chaque question.
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-[#0b1222] border border-[#334155]/80 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={cn(
                  'px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap',
                  reviewFilter === 'all'
                    ? 'bg-[#2563eb] text-white'
                    : 'text-[#94a3b8] hover:text-[#f8fafc]',
                )}
              >
                Toutes ({reviewItems.length})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('incorrect')}
                className={cn(
                  'px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap',
                  reviewFilter === 'incorrect'
                    ? 'bg-[#2563eb] text-white'
                    : 'text-[#94a3b8] hover:text-[#f8fafc]',
                )}
              >
                Erreurs ({incorrectCount})
              </button>
            </div>
          </div>

          {visibleReviewItems.length === 0 ? (
            <div className="bg-[#1e293b]/50 border border-[#334155]/80 rounded-2xl p-8 text-center">
              <CheckCircle2 size={28} className="text-emerald-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#f8fafc]">Aucune erreur sur cette tentative</p>
              <p className="text-xs text-[#94a3b8] mt-1">Toutes vos réponses sont correctes.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleReviewItems.map((item, idx) => (
                <article
                  key={item.question_id}
                  className="bg-[#1e293b]/70 border border-[#334155]/80 rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#60a5fa]">
                        Question {item.order || idx + 1}
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-[#f8fafc] leading-snug">
                        {item.text}
                      </h3>
                    </div>

                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0',
                        item.is_correct ? 'text-emerald-400' : 'text-red-400',
                      )}
                    >
                      {item.is_correct ? (
                        <>
                          <CheckCircle2 size={15} />
                          <span>Correct</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={15} />
                          <span>{item.selected_option_id ? 'Incorrect' : 'Sans réponse'}</span>
                        </>
                      )}
                    </span>
                  </div>

                  {item.options?.length > 0 ? (
                    <ul className="space-y-2">
                      {item.options.map((opt) => {
                        const isSelected = opt.id === item.selected_option_id;
                        const isCorrect = opt.id === item.correct_option_id;

                        return (
                          <li
                            key={opt.id}
                            className={cn(
                              'px-4 py-2.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3',
                              isCorrect
                                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                                : isSelected
                                  ? 'bg-red-500/10 border-red-500/40 text-red-200'
                                  : 'bg-[#0f172a]/70 border-[#334155]/60 text-[#94a3b8]',
                            )}
                          >
                            <span className="leading-snug">{opt.text}</span>
                            <span className="text-[11px] font-semibold whitespace-nowrap shrink-0">
                              {isSelected && isCorrect
                                ? 'Votre réponse · Correcte'
                                : isCorrect
                                  ? 'Bonne réponse'
                                  : isSelected
                                    ? 'Votre réponse'
                                    : null}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-[#0f172a]/80 border border-[#334155]/70 rounded-xl p-3">
                        <span className="text-[#64748b] block">Votre réponse</span>
                        <span className={item.is_correct ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                          {item.selected_option_text || 'Aucune réponse'}
                        </span>
                      </div>
                      <div className="bg-[#0f172a]/80 border border-emerald-500/30 rounded-xl p-3">
                        <span className="text-[#64748b] block">Bonne réponse</span>
                        <span className="text-emerald-400 font-semibold">
                          {item.correct_option_text || '—'}
                        </span>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
