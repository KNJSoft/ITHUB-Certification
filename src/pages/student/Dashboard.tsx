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
  CheckCircle2,
  XCircle,
  Vote,
  Clock,
  GraduationCap,
  Code2,
  Cloud,
  Shield,
  Terminal,
  Cpu,
  Layers,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  canStudentStartQuiz,
  filterStudentQuizzes,
  getRemainingAttempts,
  isQuizExpired,
  isQuizPassed,
  normalizeApiList,
  QuizFilterMode,
} from '../../utils/studentStats';
import { formatPollCountdown } from '../../utils/communityStats';
import { formatCountryDisplay } from '../../utils/countries';
import { AnimatedBubbles } from '../../components/AnimatedBubbles';
import heroLearningImg from '../../assets/images/hero_tech_community_1796285210366.jpg';

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'Débutant',
  medium: 'Intermédiaire',
  hard: 'Avancé',
};

function getCategoryVisual(category?: string) {
  const lower = (category || '').toLowerCase();
  if (lower.includes('cloud') || lower.includes('aws') || lower.includes('azure')) {
    return { Icon: Cloud, gradient: 'from-[#0284c7]/25 via-[#172554]/50 to-[#0f172a]' };
  }
  if (lower.includes('sec') || lower.includes('cyber') || lower.includes('réseau')) {
    return { Icon: Shield, gradient: 'from-[#2563eb]/25 via-[#1e1b4b]/50 to-[#0f172a]' };
  }
  if (lower.includes('linux') || lower.includes('devops') || lower.includes('sys')) {
    return { Icon: Terminal, gradient: 'from-[#0ea5e9]/25 via-[#172554]/50 to-[#0f172a]' };
  }
  if (lower.includes('ia') || lower.includes('data') || lower.includes('ml')) {
    return { Icon: Cpu, gradient: 'from-[#38bdf8]/25 via-[#1e3a8a]/45 to-[#0f172a]' };
  }
  if (lower.includes('archi') || lower.includes('design')) {
    return { Icon: Layers, gradient: 'from-[#2563eb]/25 via-[#0f172a] to-[#0f172a]' };
  }
  return { Icon: Code2, gradient: 'from-[#2563eb]/25 via-[#172554]/50 to-[#0f172a]' };
}

export const Dashboard: React.FC = () => {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [attempts, setAttempts] = useState<AttemptHistoryItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [polls, setPolls] = useState<ThemePollItem[]>([]);
  const [votingOptionKey, setVotingOptionKey] = useState<string | null>(null);
  const [showAllAttempts, setShowAllAttempts] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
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
        setError(err.message || 'Erreur lors de la récupération des modules');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    return () => {
      active = false;
    };
  }, [updateUser]);

  const featuredOpenPoll = useMemo(
    () => polls.find((p) => p.is_open && p.options.length >= 2) || polls[0] || null,
    [polls],
  );

  const nextAvailableQuiz = useMemo(
    () => quizzes.find((q) => canStudentStartQuiz(q, new Date(), certifications, attempts)) || null,
    [quizzes, certifications, attempts],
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
      // Full error feedback lives on Community page
    } finally {
      setVotingOptionKey(null);
    }
  };

  const filteredQuizzes = useMemo(
    () => filterStudentQuizzes(quizzes, searchQuery, filterMode, new Date(), certifications, attempts),
    [quizzes, searchQuery, filterMode, certifications, attempts],
  );

  const visibleAttempts = useMemo(
    () => (showAllAttempts ? attempts : attempts.slice(0, 4)),
    [attempts, showAllAttempts],
  );

  if (loading) {
    return (
      <div className="space-y-10" aria-busy="true" aria-label="Chargement de votre espace d'apprentissage">
        <div className="h-64 bg-[#111c32] border border-[#1e293b] rounded-3xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-64 bg-[#111c32] border border-[#1e293b] rounded-2xl animate-pulse" />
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

  const firstName = user?.first_name?.trim().split(' ')[0] || 'Apprenant';
  const pointsTotal = leaderboard?.me?.points ?? user?.points ?? 0;
  const globalRank = leaderboard?.me?.global_rank;
  const unlockedBadgesCount = leaderboard?.me?.unlocked_badges_count ?? user?.badges_count ?? 0;

  const filterTabs: Array<{ id: QuizFilterMode; label: string }> = [
    { id: 'all', label: 'Tous' },
    { id: 'available', label: 'À passer' },
    { id: 'completed', label: 'Déjà tentés' },
  ];

  return (
    <div className="space-y-12">
      {/* Welcoming Educational Split Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f1d38] via-[#0c162b] to-[#08101e] border border-[#1e293b] shadow-2xl shadow-[#020617]/50">
        <AnimatedBubbles variant="hero" accent="blue" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-9 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#93c5fd]">
                <span>Académie IT HUB</span>
                {user?.country && (
                  <>
                    <span aria-hidden="true" className="text-[#475569]">·</span>
                    <span className="text-[#cbd5e1]">
                      {formatCountryDisplay(user.country, user.country_code)}
                    </span>
                  </>
                )}
                {globalRank ? (
                  <>
                    <span aria-hidden="true" className="text-[#475569]">·</span>
                    <span className="font-mono tabular-nums text-[#38bdf8]">Rang #{globalRank}</span>
                  </>
                ) : null}
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#f8fafc] leading-[1.15] text-balance max-w-2xl">
                Bonjour {firstName}, prêt pour votre prochain défi tech ?
              </h1>

              <p className="text-sm sm:text-base text-[#cbd5e1] leading-relaxed max-w-xl">
                Prolongez vos sessions Meet avec des évaluations ciblées, suivez votre progression et obtenez des attestations officielles vérifiables par QR code.
              </p>

              {/* Clean Unboxed Learning Summary */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#94a3b8] pt-1">
                <span className="whitespace-nowrap">
                  <strong className="font-mono tabular-nums text-[#f8fafc]">{pointsTotal}</strong> pts
                </span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="whitespace-nowrap">
                  <strong className="font-mono tabular-nums text-[#f8fafc]">{certifications.length}</strong>{' '}
                  {certifications.length > 1 ? 'certificats' : 'certificat'}
                </span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="whitespace-nowrap">
                  <strong className="font-mono tabular-nums text-[#f8fafc]">{unlockedBadgesCount}</strong>{' '}
                  {unlockedBadgesCount > 1 ? 'badges' : 'badge'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              {nextAvailableQuiz ? (
                <button
                  type="button"
                  onClick={() => navigate(`/app/quiz/${nextAvailableQuiz.id}`)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold transition-colors shadow-lg shadow-[#2563eb]/25 whitespace-nowrap shrink-0"
                >
                  <Play size={15} fill="currentColor" className="shrink-0" />
                  <span className="max-w-[260px] sm:max-w-md truncate">Passer : {nextAvailableQuiz.title}</span>
                </button>
              ) : (
                <a
                  href="#parcours-evaluations"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold transition-colors shadow-lg shadow-[#2563eb]/25 whitespace-nowrap shrink-0"
                >
                  <GraduationCap size={16} />
                  <span>Explorer les modules</span>
                </a>
              )}

              {certifications.length > 0 ? (
                <Link
                  to="/app/certifications"
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#cbd5e1] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Award size={16} className="text-[#38bdf8]" />
                  <span>Mes certificats ({certifications.length})</span>
                  <ArrowUpRight size={14} className="text-[#64748b]" />
                </Link>
              ) : (
                <Link
                  to="/app/community"
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#cbd5e1] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Vote size={16} className="text-[#38bdf8]" />
                  <span>Thèmes des prochains Meet</span>
                  <ArrowUpRight size={14} className="text-[#64748b]" />
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full p-4 lg:p-6 flex items-stretch">
            <div className="relative w-full h-full rounded-2xl overflow-hidden border border-[#2563eb]/25 bg-[#0b152a]">
              {!heroImgFailed ? (
                <img
                  src={heroLearningImg}
                  alt="Communauté technique et parcours de certification IT HUB"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[220px] bg-gradient-to-br from-[#1d4ed8]/30 via-[#0f172a] to-[#08101e] flex flex-col items-center justify-center p-6 text-center gap-3">
                  <GraduationCap size={42} className="text-[#38bdf8]" />
                  <p className="text-sm font-semibold text-[#e2e8f0]">Apprendre, pratiquer & certifier</p>
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#08101e]/75 via-transparent to-transparent"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Educational Modules & Assessments Catalog */}
      <section id="parcours-evaluations" aria-label="Parcours et évaluations" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#1e293b]">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#f8fafc] tracking-tight">
              Parcours & Évaluations
            </h2>
            <p className="text-sm text-[#94a3b8] mt-1">
              Choisissez une thématique abordée lors de nos sessions Meet pour valider vos acquis.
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
                placeholder="Rechercher un thème..."
                className="w-full sm:w-56 pl-9 pr-3.5 py-2 bg-[#0b1324] border border-[#1e293b] rounded-xl text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb]"
              />
            </div>

            <div className="inline-flex items-center p-1 bg-[#0b1324] border border-[#1e293b] rounded-xl self-start sm:self-auto">
              {filterTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={cn(
                    'px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0',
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
          <div className="relative overflow-hidden bg-[#0f172a] border border-[#1e293b] rounded-2xl py-14 px-6 text-center">
            <AnimatedBubbles variant="subtle" accent="blue" />
            <div className="relative max-w-md mx-auto space-y-2">
              <BookOpen size={30} className="text-[#60a5fa] mx-auto mb-2" />
              <h3 className="text-base font-semibold text-[#f8fafc]">
                {quizzes.length === 0 ? 'Aucune évaluation ouverte pour le moment' : 'Aucun module trouvé'}
              </h3>
              <p className="text-sm text-[#94a3b8]">
                {quizzes.length === 0
                  ? 'De nouveaux quiz seront publiés après la prochaine session Meet.'
                  : 'Modifiez votre recherche ou affichez toutes les thématiques.'}
              </p>
              {(searchQuery || filterMode !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterMode('all');
                  }}
                  className="mt-4 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
                >
                  Tout afficher
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredQuizzes.map((quiz) => {
              const expired = !quiz.is_active || isQuizExpired(quiz.expiration_date);
              const hasPassed = isQuizPassed(quiz, certifications, attempts);
              const attemptsRemaining = getRemainingAttempts(quiz, hasPassed);
              const canStart = !expired && !hasPassed && attemptsRemaining > 0;
              const questionsCount = quiz.questions_count ?? quiz.questions?.length ?? 0;
              const difficultyLabel = DIFFICULTY_LABELS[quiz.difficulty] || quiz.difficulty || 'Standard';
              const isCertified = hasPassed || certifications.some((cert) => cert.quiz === quiz.id);
              const { Icon: CategoryIcon, gradient } = getCategoryVisual(quiz.category);

              return (
                <article
                  key={quiz.id}
                  className={cn(
                    'relative overflow-hidden bg-[#0e1729] border rounded-2xl flex flex-col justify-between transition-all duration-200',
                    expired
                      ? 'border-[#1e293b] opacity-75'
                      : isCertified
                        ? 'border-emerald-500/35 hover:border-emerald-400/60 hover:-translate-y-0.5'
                        : 'border-[#1e293b] hover:border-[#3b82f6]/55 hover:-translate-y-0.5',
                  )}
                >
                  {/* Clean Course Visual Header Band */}
                  <div className={cn('relative px-6 pt-5 pb-4 bg-gradient-to-br border-b border-[#1e293b]/80', gradient)}>
                    <AnimatedBubbles variant="subtle" accent={isCertified ? 'emerald' : 'blue'} />

                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-[#cbd5e1] min-w-0 truncate">
                        <CategoryIcon size={15} className="text-[#38bdf8] shrink-0" />
                        <span className="font-semibold text-[#93c5fd] truncate">
                          {quiz.category || 'Technologie'}
                        </span>
                        <span aria-hidden="true" className="text-[#64748b]">·</span>
                        <span className="text-[#94a3b8]">{difficultyLabel}</span>
                      </div>

                      {isCertified ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                          <CheckCircle2 size={13} />
                          <span>Certifié</span>
                        </span>
                      ) : expired ? (
                        <span className="text-xs font-semibold text-red-400 whitespace-nowrap shrink-0">
                          Clôturé
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="relative p-6 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-2">
                      <h3 className="text-lg font-bold text-[#f8fafc] leading-snug line-clamp-2">
                        {quiz.title}
                      </h3>
                      <p className="text-sm text-[#94a3b8] leading-relaxed line-clamp-2">
                        {quiz.description || 'Évaluation de compétences avec attestation officielle IT HUB.'}
                      </p>
                      {quiz.trainer_name && (
                        <p className="text-xs text-[#64748b] pt-1">
                          Session animée par <span className="text-[#cbd5e1] font-medium">{quiz.trainer_name}</span>
                        </p>
                      )}
                    </div>

                    <div className="space-y-4 pt-4 border-t border-[#1e293b]">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94a3b8] font-mono tabular-nums">
                        <span>{questionsCount || '—'} questions</span>
                        <span aria-hidden="true" className="text-[#334155]">·</span>
                        <span>{quiz.timer_minutes} min</span>
                        <span aria-hidden="true" className="text-[#334155]">·</span>
                        <span className={hasPassed ? 'text-emerald-400 font-semibold' : 'text-[#e2e8f0]'}>
                          {hasPassed ? 'Validé' : `${attemptsRemaining}/${quiz.max_attempts} essai(s)`}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={!canStart}
                        onClick={() => navigate(`/app/quiz/${quiz.id}`)}
                        className={cn(
                          'w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]',
                          canStart
                            ? 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white'
                            : hasPassed
                              ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 cursor-not-allowed'
                              : 'bg-[#1e293b]/70 text-[#64748b] cursor-not-allowed',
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
                            <span>Commencer le quiz</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Row: Community Meet Topic Vote + Recent Learning Activity */}
      <section aria-label="Vie de la communauté et dernières sessions" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Community Next Meet Topic Vote */}
        <div className="lg:col-span-5 relative overflow-hidden bg-[#0e1729] border border-[#1e293b] rounded-2xl p-6 flex flex-col justify-between gap-5">
          <AnimatedBubbles variant="subtle" accent="cyan" />
          <div className="relative space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#f8fafc] flex items-center gap-2">
                <Vote size={17} className="text-[#38bdf8]" />
                <span>Prochain thème Meet</span>
              </h2>
              {featuredOpenPoll && (
                <span className="text-xs font-mono text-[#94a3b8] inline-flex items-center gap-1 shrink-0">
                  <Clock size={12} />
                  {formatPollCountdown(featuredOpenPoll.expiration_date)}
                </span>
              )}
            </div>

            {featuredOpenPoll ? (
              <>
                <p className="text-sm font-semibold text-[#e2e8f0]">{featuredOpenPoll.title}</p>
                <div className="space-y-2">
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
                          'w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition-colors flex items-center justify-between gap-3',
                          isVoted
                            ? 'bg-[#2563eb]/20 border-[#38bdf8] text-white font-semibold'
                            : 'bg-[#08101e] border-[#1e293b] text-[#cbd5e1] hover:border-[#3b82f6]/60',
                        )}
                      >
                        <span className="truncate">{opt.title}</span>
                        <span className="font-mono tabular-nums text-[#93c5fd] shrink-0">
                          {opt.percentage ?? 0}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-sm text-[#94a3b8] leading-relaxed">
                Aucun vote ouvert actuellement. Retrouvez le classement des membres et vos badges sur l&apos;espace communauté.
              </p>
            )}
          </div>

          <Link
            to="/app/community"
            className="relative inline-flex items-center gap-1.5 text-xs font-semibold text-[#60a5fa] hover:text-[#93c5fd] self-start"
          >
            <span>Accéder à la communauté & au classement</span>
            <ArrowUpRight size={14} />
          </Link>
        </div>

        {/* Recent Learning Activity (Clean List, No Heavy CRM Table) */}
        <div className="lg:col-span-7 bg-[#0e1729] border border-[#1e293b] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#f8fafc]">Mes dernières évaluations</h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                Accédez au corrigé détaillé de vos sessions récentes.
              </p>
            </div>
            {attempts.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllAttempts((prev) => !prev)}
                className="text-xs font-semibold text-[#60a5fa] hover:text-[#93c5fd] whitespace-nowrap shrink-0"
              >
                {showAllAttempts ? 'Réduire' : `Tout voir (${attempts.length})`}
              </button>
            )}
          </div>

          {attempts.length === 0 ? (
            <div className="py-10 text-center space-y-2 border-t border-[#1e293b]">
              <p className="text-sm font-medium text-[#cbd5e1]">Aucune session terminée pour l&apos;instant</p>
              <p className="text-xs text-[#94a3b8]">
                Lancez un module ci-dessus pour retrouver ici vos scores et vos corrections.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#1e293b]">
              {visibleAttempts.map((attempt) => {
                const formattedDate = new Date(attempt.attempt_date).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                });
                return (
                  <li
                    key={attempt.id}
                    className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-[#f8fafc] truncate">{attempt.quiz_title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                        <span className="font-mono tabular-nums">{formattedDate}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums font-semibold text-[#e2e8f0]">
                          {attempt.score}%
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 font-semibold',
                            attempt.passed ? 'text-emerald-400' : 'text-red-400',
                          )}
                        >
                          {attempt.passed ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                          <span>{attempt.passed ? 'Validé' : 'Non validé'}</span>
                        </span>
                      </div>
                    </div>

                    <Link
                      to={`/app/attempts/${attempt.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60a5fa] hover:text-[#93c5fd] whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      <span>Voir le corrigé</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
