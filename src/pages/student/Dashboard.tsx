import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { quizService, studentService } from '../../api/services';
import { useAuthStore } from '../../store/authStore';
import {
  AttemptHistoryItem,
  Certification,
  LeaderboardResponse,
  Quiz,
  ThemePollItem,
} from '../../api/types';
import {
  Play,
  Search,
  BookOpen,
  Award,
  ArrowUpRight,
  History,
  CheckCircle2,
  XCircle,
  Trophy,
  Vote,
  TrendingUp,
  Clock,
  Sparkles,
  Zap,
  Target,
  MapPin,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  computeStudentStats,
  filterStudentQuizzes,
  getRemainingAttempts,
  isQuizExpired,
  isQuizPassed,
  normalizeApiList,
  QuizFilterMode,
} from '../../utils/studentStats';
import { buildStudentScoreSeries, formatPollCountdown } from '../../utils/communityStats';
import { formatCountryDisplay } from '../../utils/countries';
import { TrendAreaChart, DonutProgressChart } from '../../components/charts/StatsCharts';
import { AnimatedBubbles } from '../../components/AnimatedBubbles';

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'Débutant',
  medium: 'Intermédiaire',
  hard: 'Avancé',
};

export const Dashboard: React.FC = () => {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [attempts, setAttempts] = useState<AttemptHistoryItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [polls, setPolls] = useState<ThemePollItem[]>([]);
  const [votingOptionKey, setVotingOptionKey] = useState<string | null>(null);
  const [showAllAttempts, setShowAllAttempts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<QuizFilterMode>('all');
  const { user, updateUser } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      try {
        const [quizzesData, certsData, attemptsData, lbData, pollsData] = await Promise.all([
          quizService.getQuizzes(),
          studentService.getCertifications().catch(() => []),
          studentService.getAttempts().catch(() => []),
          studentService.getLeaderboard().catch(() => null),
          studentService.getThemePolls().catch(() => []),
        ]);
        if (!active) return;
        setQuizzes(normalizeApiList<Quiz>(quizzesData));
        setCertifications(normalizeApiList<Certification>(certsData));
        setAttempts(normalizeApiList<AttemptHistoryItem>(attemptsData));
        if (lbData) {
          setLeaderboard(lbData);
          if (lbData.me) {
            updateUser({
              points: lbData.me.points,
              badges_count: lbData.me.unlocked_badges_count,
            });
          }
        }
        setPolls(Array.isArray(pollsData) ? pollsData : []);
      } catch (err: any) {
        if (!active) return;
        setError(err.message || 'Erreur lors de la récupération des quiz');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    return () => {
      active = false;
    };
  }, [updateUser]);

  const stats = useMemo(
    () => computeStudentStats(quizzes, certifications),
    [quizzes, certifications],
  );

  const scoreSeries = useMemo(
    () => buildStudentScoreSeries(attempts).map((pt) => ({ label: pt.label, primary: pt.value })),
    [attempts],
  );

  const featuredOpenPoll = useMemo(
    () => polls.find((p) => p.is_open && p.options.length >= 2) || polls[0] || null,
    [polls],
  );

  const handleQuickVote = async (pollId: string, optionId: string) => {
    setVotingOptionKey(`${pollId}:${optionId}`);
    try {
      const res = await studentService.voteThemePoll(pollId, optionId);
      if (res?.poll) {
        setPolls((prev) => prev.map((p) => (p.id === pollId ? res.poll : p)));
      }
      if (typeof res?.total_points === 'number') {
        updateUser({ points: res.total_points });
        setLeaderboard((prev) =>
          prev?.me ? { ...prev, me: { ...prev.me, points: res.total_points } } : prev,
        );
      }
    } catch {
      // Full error handling lives on Community page
    } finally {
      setVotingOptionKey(null);
    }
  };

  const filteredQuizzes = useMemo(
    () => filterStudentQuizzes(quizzes, searchQuery, filterMode, new Date(), certifications, attempts),
    [quizzes, searchQuery, filterMode, certifications, attempts],
  );

  const visibleAttempts = useMemo(
    () => (showAllAttempts ? attempts : attempts.slice(0, 6)),
    [attempts, showAllAttempts],
  );

  if (loading) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label="Chargement du tableau de bord">
        <div className="h-44 bg-[#1e293b]/70 border border-[#334155]/60 rounded-3xl animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-32 bg-[#1e293b]/60 border border-[#334155]/50 rounded-2xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-64 bg-[#1e293b]/60 border border-[#334155]/50 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-20">
        <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-400 px-6 py-4 rounded-xl text-sm font-medium max-w-md text-center">
          {error}
        </div>
      </div>
    );
  }

  const firstName = user?.first_name?.trim().split(' ')[0] || 'Étudiant';
  const pointsTotal = leaderboard?.me?.points ?? user?.points ?? 0;
  const globalRank = leaderboard?.me?.global_rank;

  const statItems = [
    {
      label: 'Évaluations actives',
      value: stats.availableCount,
      detail: `sur ${stats.totalQuizzes} au total`,
      icon: Zap,
      accent: 'blue' as const,
      iconColor: 'text-[#60a5fa] bg-[#2563eb]/15 border-[#3b82f6]/30',
    },
    {
      label: 'Tentatives effectuées',
      value: Math.max(stats.totalAttempts, attempts.length),
      detail: `${stats.attemptedQuizzesCount} quiz entamés`,
      icon: Target,
      accent: 'cyan' as const,
      iconColor: 'text-[#38bdf8] bg-[#0284c7]/15 border-[#38bdf8]/30',
    },
    {
      label: 'Certifications obtenues',
      value: stats.certificationsCount,
      detail: 'attestations officielles',
      icon: Award,
      accent: 'emerald' as const,
      iconColor: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    },
    {
      label: 'Taux de validation',
      value: `${stats.certificationRate}%`,
      detail: 'parcours complétés',
      icon: TrendingUp,
      accent: 'amber' as const,
      iconColor: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
    },
  ];

  const filterTabs: Array<{ id: QuizFilterMode; label: string }> = [
    { id: 'all', label: 'Tous' },
    { id: 'available', label: 'Disponibles' },
    { id: 'completed', label: 'Déjà tentés' },
  ];

  return (
    <div className="space-y-10">
      {/* Welcoming Hero Card with Animated Bubbles */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1d4ed8]/35 via-[#172554]/65 to-[#0b1222] border border-[#3b82f6]/35 p-6 sm:p-8 shadow-xl shadow-[#020617]/40">
        <AnimatedBubbles variant="hero" accent="blue" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#93c5fd]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={14} className="text-[#38bdf8]" />
                <span>Espace d&apos;apprentissage IT HUB</span>
              </span>
              {user?.country && (
                <>
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span className="inline-flex items-center gap-1 text-[#cbd5e1]">
                    <MapPin size={12} className="text-[#60a5fa]" />
                    {formatCountryDisplay(user.country, user.country_code)}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#f8fafc] text-balance">
              Bonjour {firstName}, prêt pour votre prochaine certification ?
            </h1>

            <p className="text-sm sm:text-base text-[#cbd5e1] leading-relaxed">
              Validez vos compétences après nos sessions Meet, cumulez{' '}
              <span className="font-mono font-bold text-[#38bdf8] tabular-nums">{pointsTotal} pts</span>
              {globalRank ? (
                <>
                  {' '}
                  (rang mondial <span className="font-mono font-bold text-white tabular-nums">#{globalRank}</span>)
                </>
              ) : null}{' '}
              et décrochez vos attestations vérifiables.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="#quiz-catalogue"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold transition-all shadow-lg shadow-[#2563eb]/30 whitespace-nowrap"
            >
              <Play size={14} fill="currentColor" />
              <span>Explorer les quiz</span>
            </a>

            {certifications.length > 0 ? (
              <button
                type="button"
                onClick={() => navigate('/app/certifications')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0b1222]/80 hover:bg-[#1e293b] border border-[#3b82f6]/35 text-sm font-semibold text-[#f8fafc] transition-colors whitespace-nowrap"
              >
                <Award size={16} className="text-[#60a5fa]" />
                <span>Mes certificats ({certifications.length})</span>
                <ArrowUpRight size={15} className="text-[#94a3b8]" />
              </button>
            ) : (
              <Link
                to="/app/community"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0b1222]/80 hover:bg-[#1e293b] border border-[#3b82f6]/35 text-sm font-semibold text-[#f8fafc] transition-colors whitespace-nowrap"
              >
                <Trophy size={16} className="text-[#38bdf8]" />
                <span>Communauté & Votes</span>
                <ArrowUpRight size={15} className="text-[#94a3b8]" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* KPI Strip with Animated Bubbles */}
      <section aria-label="Indicateurs de progression" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statItems.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/80 hover:border-[#3b82f6]/50 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 shadow-lg shadow-[#020617]/30"
            >
              <AnimatedBubbles variant="subtle" accent={item.accent} />

              <div className="relative flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-[#94a3b8] leading-snug">{item.label}</p>
                <div className={cn('w-9 h-9 rounded-xl border flex items-center justify-center shrink-0', item.iconColor)}>
                  <Icon size={17} />
                </div>
              </div>

              <div className="relative">
                <p className="text-2xl sm:text-3xl font-extrabold text-[#f8fafc] font-mono tabular-nums tracking-tight">
                  {item.value}
                </p>
                <p className="text-xs text-[#94a3b8] mt-1">{item.detail}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Graphical Progression & Community Quick Vote */}
      <section aria-label="Graphique de progression et communauté" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="relative overflow-hidden lg:col-span-7 bg-gradient-to-br from-[#1e293b]/90 via-[#152036]/95 to-[#0b1222] border border-[#334155]/80 rounded-2xl p-5 sm:p-6 space-y-4">
          <AnimatedBubbles variant="subtle" accent="blue" />
          <div className="relative flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#f8fafc] flex items-center gap-2">
                <TrendingUp size={17} className="text-[#38bdf8]" />
                <span>Évolution de vos scores</span>
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                Courbe de performance sur vos dernières évaluations passées.
              </p>
            </div>
            <Link
              to="/app/community"
              className="text-xs font-semibold text-[#60a5fa] hover:text-[#93c5fd] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Classement</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>
          <div className="relative">
            <TrendAreaChart
              items={scoreSeries}
              primaryLabel="Score obtenu (%)"
              accentColor="#2563eb"
              fixedMax={100}
              unitSuffix="%"
              emptyMessage="Passez votre premier quiz pour visualiser votre courbe de progression."
            />
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/80 hover:border-[#3b82f6]/50 rounded-2xl p-5 space-y-4 transition-colors">
            <AnimatedBubbles variant="card" accent="cyan" />
            <div className="relative flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#f8fafc] flex items-center gap-2">
                <Trophy size={16} className="text-[#38bdf8]" />
                <span>Points & Badges</span>
              </h2>
              <span className="font-mono text-xs font-bold text-[#93c5fd] bg-[#2563eb]/20 border border-[#3b82f6]/35 px-2.5 py-1 rounded-lg tabular-nums">
                {leaderboard?.me?.points ?? 0} pts
              </span>
            </div>
            <div className="relative">
              <DonutProgressChart
                percentage={
                  leaderboard?.me?.total_badges_count
                    ? Math.round(
                        ((leaderboard.me.unlocked_badges_count || 0) / leaderboard.me.total_badges_count) * 100,
                      )
                    : 0
                }
                label={`${leaderboard?.me?.unlocked_badges_count ?? 0} / ${leaderboard?.me?.total_badges_count ?? 0} badges débloqués`}
                sublabel={
                  leaderboard?.me?.global_rank
                    ? `Classement mondial : #${leaderboard.me.global_rank} sur ${leaderboard.me.total_students}`
                    : 'Complétez des quiz pour grimper dans le classement.'
                }
                accentColor="#2563eb"
                size={96}
              />
            </div>
          </div>

          {featuredOpenPoll && (
            <div className="relative overflow-hidden bg-gradient-to-br from-[#1e3a8a]/30 via-[#152036]/95 to-[#0b1222] border border-[#3b82f6]/40 rounded-2xl p-5 space-y-3">
              <AnimatedBubbles variant="card" accent="blue" />
              <div className="relative flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#f8fafc] flex items-center gap-2 truncate">
                  <Vote size={16} className="text-[#60a5fa] shrink-0" />
                  <span className="truncate">{featuredOpenPoll.title}</span>
                </h2>
                <span className="text-[11px] font-mono text-[#93c5fd] shrink-0 inline-flex items-center gap-1">
                  <Clock size={11} />
                  {formatPollCountdown(featuredOpenPoll.expiration_date)}
                </span>
              </div>
              <div className="relative space-y-2">
                {featuredOpenPoll.options.slice(0, 3).map((opt) => {
                  const isVoted = featuredOpenPoll.user_voted_option_id === opt.id;
                  const optId = opt.id || '';
                  return (
                    <button
                      key={optId || opt.title}
                      type="button"
                      disabled={!featuredOpenPoll.is_open || !optId || votingOptionKey === `${featuredOpenPoll.id}:${optId}`}
                      onClick={() => optId && handleQuickVote(featuredOpenPoll.id, optId)}
                      className={cn(
                        'w-full text-left px-3 py-2 rounded-xl border text-xs transition-colors flex items-center justify-between gap-3',
                        isVoted
                          ? 'bg-[#2563eb]/25 border-[#38bdf8] text-white font-semibold'
                          : 'bg-[#0b1222]/85 border-[#334155] text-[#cbd5e1] hover:border-[#3b82f6]/70',
                      )}
                    >
                      <span className="truncate">{opt.title}</span>
                      <span className="font-mono tabular-nums text-[11px] text-[#93c5fd] shrink-0">
                        {opt.percentage ?? 0}%
                      </span>
                    </button>
                  );
                })}
              </div>
              <Link
                to="/app/community"
                className="relative inline-flex items-center gap-1 text-xs font-semibold text-[#60a5fa] hover:text-[#93c5fd]"
              >
                <span>Voir tous les votes de thèmes</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Catalogue des évaluations */}
      <section id="quiz-catalogue" aria-label="Évaluations disponibles" className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#1e293b]">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#f8fafc]">Évaluations disponibles</h2>
            <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
              Sélectionnez une certification pour démarrer votre session chronométrée.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
              <label htmlFor="quiz-search" className="sr-only">Rechercher une évaluation</label>
              <input
                id="quiz-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un quiz..."
                className="w-full sm:w-56 pl-9 pr-3.5 py-2 bg-[#0b1222] border border-[#334155] rounded-xl text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb]"
              />
            </div>

            <div className="inline-flex items-center p-1 bg-[#0b1222] border border-[#334155]/80 rounded-xl self-start sm:self-auto">
              {filterTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={cn(
                    'px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0',
                    filterMode === tab.id
                      ? 'bg-[#2563eb] text-white'
                      : 'text-[#94a3b8] hover:text-[#f8fafc]',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredQuizzes.length === 0 ? (
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/70 to-[#0b1222] border border-[#334155]/70 rounded-2xl py-16 px-6 text-center">
            <AnimatedBubbles variant="subtle" accent="blue" />
            <div className="relative">
              <BookOpen size={32} className="text-[#60a5fa] mx-auto mb-3" />
              <h3 className="text-base font-semibold text-[#f8fafc]">
                {quizzes.length === 0 ? 'Aucune évaluation disponible' : 'Aucun résultat pour cette recherche'}
              </h3>
              <p className="text-sm text-[#94a3b8] mt-1 max-w-md mx-auto">
                {quizzes.length === 0
                  ? 'De nouvelles certifications seront publiées prochainement par votre formateur.'
                  : 'Essayez un autre mot-clé ou réinitialisez les filtres.'}
              </p>
              {(searchQuery || filterMode !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterMode('all');
                  }}
                  className="mt-5 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
                >
                  Afficher toutes les évaluations
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredQuizzes.map((quiz) => {
              const expired = !quiz.is_active || isQuizExpired(quiz.expiration_date);
              const hasPassed = isQuizPassed(quiz, certifications, attempts);
              const attemptsRemaining = getRemainingAttempts(quiz, hasPassed);
              const canStart = !expired && !hasPassed && attemptsRemaining > 0;
              const questionsCount = quiz.questions_count ?? quiz.questions?.length ?? 0;
              const difficultyLabel = DIFFICULTY_LABELS[quiz.difficulty] || quiz.difficulty || 'Standard';
              const isCertified = hasPassed || certifications.some((cert) => cert.quiz === quiz.id);

              return (
                <article
                  key={quiz.id}
                  className={cn(
                    'relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border rounded-2xl p-6 flex flex-col justify-between gap-5 transition-all duration-200 shadow-lg shadow-[#020617]/30',
                    expired
                      ? 'border-[#334155]/50 opacity-75'
                      : isCertified
                        ? 'border-emerald-500/40 hover:border-emerald-400/70 hover:-translate-y-0.5'
                        : 'border-[#334155]/85 hover:border-[#3b82f6]/65 hover:-translate-y-0.5',
                  )}
                >
                  {!expired && (
                    <AnimatedBubbles variant="card" accent={isCertified ? 'emerald' : 'blue'} />
                  )}

                  <div className="relative space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#94a3b8]">
                      <div className="flex items-center gap-2 min-w-0 truncate">
                        <span className="font-semibold text-[#60a5fa] truncate">{quiz.category || 'Général'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{difficultyLabel}</span>
                      </div>
                      {isCertified ? (
                        <span className="text-emerald-400 font-semibold whitespace-nowrap shrink-0">Certifié</span>
                      ) : expired ? (
                        <span className="text-red-400 font-semibold whitespace-nowrap shrink-0">Expiré</span>
                      ) : null}
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-[#f8fafc] leading-snug line-clamp-2">
                        {quiz.title}
                      </h3>
                      <p className="text-sm text-[#94a3b8] leading-relaxed mt-1.5 line-clamp-2">
                        {quiz.description || 'Évaluation de compétences avec attestation officielle IT HUB.'}
                      </p>
                    </div>
                  </div>

                  <div className="relative space-y-4 pt-4 border-t border-[#334155]/60">
                    <dl className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <dt className="text-[#94a3b8]">Questions</dt>
                        <dd className="font-mono tabular-nums font-semibold text-[#f8fafc] mt-0.5">
                          {questionsCount || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#94a3b8]">Durée</dt>
                        <dd className="font-mono tabular-nums font-semibold text-[#f8fafc] mt-0.5">
                          {quiz.timer_minutes} min
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#94a3b8]">Essais rest.</dt>
                        <dd className="font-mono tabular-nums font-semibold text-[#f8fafc] mt-0.5">
                          {hasPassed ? 'Validé' : `${attemptsRemaining}/${quiz.max_attempts}`}
                        </dd>
                      </div>
                    </dl>

                    <button
                      type="button"
                      disabled={!canStart}
                      onClick={() => navigate(`/app/quiz/${quiz.id}`)}
                      className={cn(
                        'w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]',
                        canStart
                          ? 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-md shadow-[#2563eb]/25'
                          : hasPassed
                            ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 cursor-not-allowed'
                            : 'bg-[#334155]/60 text-[#94a3b8] cursor-not-allowed',
                      )}
                    >
                      {hasPassed ? (
                        <>
                          <CheckCircle2 size={15} />
                          <span>Déjà validé</span>
                        </>
                      ) : expired ? (
                        <span>Session clôturée</span>
                      ) : attemptsRemaining === 0 ? (
                        <span>Tentatives épuisées</span>
                      ) : (
                        <>
                          <Play size={14} fill="currentColor" />
                          <span>Lancer le quiz</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Historique des tentatives */}
      <section aria-label="Historique des tentatives" className="space-y-4">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#1e293b]">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#f8fafc]">Historique des tentatives</h2>
            <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
              Consultez vos scores précédents et accédez au corrigé détaillé.
            </p>
          </div>
          {attempts.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllAttempts((prev) => !prev)}
              className="text-xs font-semibold text-[#60a5fa] hover:text-[#93c5fd] whitespace-nowrap shrink-0"
            >
              {showAllAttempts ? 'Afficher moins' : `Voir tout (${attempts.length})`}
            </button>
          )}
        </div>

        {attempts.length === 0 ? (
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/70 to-[#0b1222] border border-[#334155]/70 rounded-2xl py-10 px-6 text-center">
            <AnimatedBubbles variant="subtle" accent="blue" />
            <div className="relative">
              <History size={28} className="text-[#60a5fa] mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-[#f8fafc]">Aucune tentative enregistrée</p>
              <p className="text-xs text-[#94a3b8] mt-1">
                Vos évaluations passées et leurs corrections détaillées apparaîtront ici.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block bg-gradient-to-br from-[#1e293b]/85 to-[#0b1222] border border-[#334155]/80 rounded-2xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#334155]/70 text-xs font-medium text-[#94a3b8] bg-[#0b1222]/70">
                    <th className="py-3.5 px-5">Évaluation</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Score</th>
                    <th className="py-3.5 px-4">Statut</th>
                    <th className="py-3.5 px-5 text-right">Correction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#334155]/50 text-sm">
                  {visibleAttempts.map((attempt) => {
                    const formattedDate = new Date(attempt.attempt_date).toLocaleDateString('fr-FR', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    });
                    return (
                      <tr key={attempt.id} className="hover:bg-[#1e293b]/80 transition-colors">
                        <td className="py-3.5 px-5 font-semibold text-[#f8fafc]">
                          <div>{attempt.quiz_title}</div>
                          {attempt.quiz_category && (
                            <div className="text-xs font-normal text-[#94a3b8]">{attempt.quiz_category}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-[#94a3b8]">
                          {formattedDate}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[#f8fafc]">
                          {attempt.score}%
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap',
                              attempt.passed ? 'text-emerald-400' : 'text-red-400',
                            )}
                          >
                            {attempt.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                            <span>{attempt.passed ? 'Validé' : 'Non validé'}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <Link
                            to={`/app/attempts/${attempt.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b1222] hover:bg-[#2563eb] border border-[#334155] hover:border-[#2563eb] text-xs font-semibold text-[#f8fafc] transition-colors whitespace-nowrap"
                          >
                            <span>Voir la correction</span>
                            <ArrowUpRight size={13} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden space-y-3">
              {visibleAttempts.map((attempt) => {
                const formattedDate = new Date(attempt.attempt_date).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                });
                return (
                  <div
                    key={attempt.id}
                    className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/90 to-[#0b1222] border border-[#334155]/80 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#f8fafc] truncate">{attempt.quiz_title}</p>
                        <p className="text-xs font-mono tabular-nums text-[#94a3b8] mt-0.5">{formattedDate}</p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-sm text-[#f8fafc] shrink-0">
                        {attempt.score}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#334155]/60">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 text-xs font-semibold',
                          attempt.passed ? 'text-emerald-400' : 'text-red-400',
                        )}
                      >
                        {attempt.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                        <span>{attempt.passed ? 'Validé' : 'Non validé'}</span>
                      </span>

                      <Link
                        to={`/app/attempts/${attempt.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0b1222] border border-[#334155] text-xs font-semibold text-[#f8fafc]"
                      >
                        <span>Voir la correction</span>
                        <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
