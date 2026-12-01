import React from 'react';
import { useLocation, useNavigate, useParams, Link } from 'react-router-dom';
import { Award, XCircle, RefreshCw, Home, ArrowRight, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

export const QuizResult: React.FC = () => {
  const { state } = useLocation();
  const { id } = useParams();
  const navigate = useNavigate();

  if (!state?.result) {
    return (
      <div className="max-w-md mx-auto py-20 text-center space-y-4">
        <p className="text-sm text-[#94a3b8]">Aucun résultat d&apos;évaluation disponible.</p>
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

  const { attempt, correct_answers, remaining_attempts } = state.result;
  const { score, passed, quiz_title } = attempt;
  const totalQuestions = correct_answers ? Object.keys(correct_answers).length : 0;
  const precision = Math.round(score);

  return (
    <div className="max-w-xl mx-auto py-6 sm:py-10">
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
                {totalQuestions > 0 ? `Précision (${totalQuestions} questions)` : 'Précision'}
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
                  onClick={() => navigate(`/app/quiz/${id}`)}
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
    </div>
  );
};
