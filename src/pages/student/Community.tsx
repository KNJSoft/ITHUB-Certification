import React, { useEffect, useMemo, useState } from 'react';
import { studentService } from '../../api/services';
import { LeaderboardResponse, ThemePollItem, UnlockedBadgeSummary } from '../../api/types';
import { useAuthStore } from '../../store/authStore';
import { UserAvatar } from '../../components/UserAvatar';
import { BadgeIcon } from '../../components/BadgeIcon';
import { DonutProgressChart, HorizontalBarChart } from '../../components/charts/StatsCharts';
import { formatBadgeRule, formatPollCountdown } from '../../utils/communityStats';
import { formatCountryDisplay } from '../../utils/countries';
import { AnimatedBubbles } from '../../components/AnimatedBubbles';
import {
  Trophy,
  Globe2,
  MapPin,
  Award,
  Sparkles,
  Vote,
  CheckCircle2,
  Clock,
  Lock,
  Flame,
  TrendingUp,
} from 'lucide-react';
import { cn } from '../../lib/utils';

type CommunityTab = 'leaderboard' | 'badges' | 'polls';
type LeaderboardScope = 'global' | 'country';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export const Community: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState<CommunityTab>('leaderboard');
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const [selectedCountry, setSelectedCountry] = useState<string>(user?.country || '');
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [polls, setPolls] = useState<ThemePollItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [countryLoading, setCountryLoading] = useState(false);
  const [error, setError] = useState('');
  const [votingKey, setVotingKey] = useState<string | null>(null);
  const [voteBanner, setVoteBanner] = useState<{
    message: string;
    pointsEarned: number;
    badges: UnlockedBadgeSummary[];
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const [lbRes, pollsRes] = await Promise.all([
          studentService.getLeaderboard(user?.country || undefined),
          studentService.getThemePolls(),
        ]);
        if (!mounted) return;
        setLeaderboard(lbRes);
        if (lbRes?.selected_country) {
          setSelectedCountry(lbRes.selected_country);
        }
        if (lbRes?.me) {
          updateUser({
            points: lbRes.me.points,
            badges_count: lbRes.me.unlocked_badges_count,
          });
        }
        setPolls(Array.isArray(pollsRes) ? pollsRes : []);
      } catch (err: any) {
        if (!mounted) return;
        setError(err.message || 'Impossible de charger les données communautaires');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const handleCountryChange = async (nextCountry: string) => {
    setSelectedCountry(nextCountry);
    setScope('country');
    setCountryLoading(true);
    try {
      const lbRes = await studentService.getLeaderboard(nextCountry);
      setLeaderboard(lbRes);
    } catch (err: any) {
      setError(err.message || 'Erreur lors du filtrage par pays');
    } finally {
      setCountryLoading(false);
    }
  };

  const handleVote = async (pollId: string, optionId: string) => {
    setVotingKey(`${pollId}:${optionId}`);
    setError('');
    try {
      const res = await studentService.voteThemePoll(pollId, optionId);
      if (res?.poll) {
        setPolls((prev) => prev.map((p) => (p.id === pollId ? res.poll : p)));
      }
      if (typeof res?.total_points === 'number') {
        updateUser({
          points: res.total_points,
          badges_count:
            (leaderboard?.me?.unlocked_badges_count || 0) + (res.newly_unlocked_badges?.length || 0),
        });
        const refreshedLb = await studentService.getLeaderboard(selectedCountry || undefined).catch(() => null);
        if (refreshedLb) setLeaderboard(refreshedLb);
      }
      setVoteBanner({
        message: 'Votre vote a bien été enregistré !',
        pointsEarned: res?.points_earned || 0,
        badges: res?.newly_unlocked_badges || [],
      });
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'enregistrement du vote");
    } finally {
      setVotingKey(null);
    }
  };

  const displayedEntries = useMemo(() => {
    if (!leaderboard) return [];
    const list = scope === 'global' ? leaderboard.global_leaderboard : leaderboard.country_leaderboard;
    return Array.isArray(list) ? list : [];
  }, [leaderboard, scope]);

  const topThree = useMemo(() => displayedEntries.slice(0, 3), [displayedEntries]);

  const unlockedBadges = useMemo(
    () => (leaderboard?.badges || []).filter((b) => b.unlocked),
    [leaderboard],
  );
  const lockedBadges = useMemo(
    () => (leaderboard?.badges || []).filter((b) => !b.unlocked),
    [leaderboard],
  );

  const badgesCompletionPct = useMemo(() => {
    const total = leaderboard?.me?.total_badges_count || 0;
    if (total === 0) return 0;
    return Math.round(((leaderboard?.me?.unlocked_badges_count || 0) / total) * 100);
  }, [leaderboard]);

  const countryBarItems = useMemo(() => {
    return (leaderboard?.countries || []).slice(0, 7).map((c) => ({
      id: c.country,
      label: c.country,
      value: c.total_points,
      valueLabel: `${c.total_points} pts`,
      helper: `${c.members_count} membre${c.members_count > 1 ? 's' : ''}`,
      color: c.country.toLowerCase() === (selectedCountry || '').toLowerCase() ? '#38bdf8' : '#2563eb',
    }));
  }, [leaderboard, selectedCountry]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement de l'espace communauté">
        <div className="h-10 w-72 bg-[#1e293b] rounded-xl animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-[#1e293b]/70 border border-[#334155]/60 rounded-2xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-[#1e293b]/60 border border-[#334155]/60 rounded-2xl animate-pulse" />
      </div>
    );
  }

  const me = leaderboard?.me;
  const openPollsCount = polls.filter((p) => p.is_open).length;

  return (
    <div className="space-y-8">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0284c7]/30 via-[#172554]/65 to-[#0b1222] border border-[#38bdf8]/35 p-6 sm:p-8 shadow-xl shadow-[#020617]/35">
        <AnimatedBubbles variant="hero" accent="cyan" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#38bdf8] mb-2">
              <Sparkles size={14} />
              <span>Communauté IT HUB</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Classement, Badges & Votes de Thèmes
            </h1>
            <p className="text-[#cbd5e1] text-sm mt-1">
              Cumulez des points à chaque session, débloquez des badges et élisez les prochains sujets Meet.
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-[#0b1222]/85 border border-[#334155] rounded-xl self-start">
            {(
              [
                { id: 'leaderboard', label: 'Classement', icon: Trophy },
                { id: 'badges', label: `Badges (${me?.unlocked_badges_count ?? 0})`, icon: Award },
                { id: 'polls', label: `Votes (${openPollsCount})`, icon: Vote },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all',
                    active
                      ? 'bg-[#2563eb] text-white shadow-sm'
                      : 'text-[#94a3b8] hover:text-white',
                  )}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {voteBanner && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#2563eb]/20 via-[#0284c7]/15 to-emerald-500/15 border border-[#38bdf8]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2563eb] text-white flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <p className="text-sm font-bold text-white">{voteBanner.message}</p>
              <p className="text-xs text-[#bae6fd]">
                {voteBanner.pointsEarned > 0
                  ? `+${voteBanner.pointsEarned} points ajoutés à votre profil`
                  : 'Votre choix a été mis à jour.'}
                {voteBanner.badges.length > 0 &&
                  ` · Badge débloqué : ${voteBanner.badges.map((b) => b.name).join(', ')}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setVoteBanner(null)}
            className="text-xs font-bold text-[#94a3b8] hover:text-white self-end sm:self-center"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Personal KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Vos statistiques communautaires">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/85 rounded-2xl p-5">
          <AnimatedBubbles variant="subtle" accent="amber" />
          <div className="relative flex items-center justify-between text-xs font-semibold text-[#94a3b8] mb-2">
            <span>Points cumulés</span>
            <Flame size={16} className="text-amber-400" />
          </div>
          <p className="relative text-3xl font-black text-white tabular-nums">{me?.points ?? 0}</p>
          <p className="relative text-[11px] text-[#38bdf8] font-medium mt-1">
            Quiz, avis & participation
          </p>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/85 rounded-2xl p-5">
          <AnimatedBubbles variant="subtle" accent="cyan" />
          <div className="relative flex items-center justify-between text-xs font-semibold text-[#94a3b8] mb-2">
            <span>Rang mondial</span>
            <Globe2 size={16} className="text-[#38bdf8]" />
          </div>
          <p className="relative text-3xl font-black text-white tabular-nums">
            {me?.global_rank ? `#${me.global_rank}` : '—'}
          </p>
          <p className="relative text-[11px] text-[#94a3b8] mt-1">
            sur {me?.total_students ?? 0} étudiants
          </p>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/85 rounded-2xl p-5">
          <AnimatedBubbles variant="subtle" accent="emerald" />
          <div className="relative flex items-center justify-between text-xs font-semibold text-[#94a3b8] mb-2">
            <span>Rang ({me?.country || 'Pays'})</span>
            <MapPin size={16} className="text-emerald-400" />
          </div>
          <p className="relative text-3xl font-black text-white tabular-nums">
            {me?.country_rank ? `#${me.country_rank}` : '—'}
          </p>
          <p className="relative text-[11px] text-[#94a3b8] mt-1">
            {me?.country ? formatCountryDisplay(me.country, user?.country_code) : 'Ajoutez votre pays dans Profil'}
          </p>
        </div>

        <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/85 rounded-2xl p-5">
          <AnimatedBubbles variant="subtle" accent="blue" />
          <div className="relative flex items-center justify-between text-xs font-semibold text-[#94a3b8] mb-2">
            <span>Badges obtenus</span>
            <Award size={16} className="text-[#60a5fa]" />
          </div>
          <p className="relative text-3xl font-black text-white tabular-nums">
            {me?.unlocked_badges_count ?? 0}
            <span className="text-base font-bold text-[#64748b]">/{me?.total_badges_count ?? 0}</span>
          </p>
          <p className="relative text-[11px] text-[#94a3b8] mt-1">{badgesCompletionPct}% complétés</p>
        </div>
      </section>

      {/* TAB 1: LEADERBOARD */}
      {activeTab === 'leaderboard' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-6">
            {/* Scope & Country Selector */}
            <div className="bg-[#1e293b]/80 border border-[#334155] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="inline-flex items-center p-1 bg-[#0f172a] border border-[#334155] rounded-xl">
                <button
                  type="button"
                  onClick={() => setScope('global')}
                  className={cn(
                    'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all',
                    scope === 'global'
                      ? 'bg-[#2563eb] text-white'
                      : 'text-[#94a3b8] hover:text-white',
                  )}
                >
                  <Globe2 size={14} />
                  <span>Classement Général</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScope('country')}
                  className={cn(
                    'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all',
                    scope === 'country'
                      ? 'bg-[#2563eb] text-white'
                      : 'text-[#94a3b8] hover:text-white',
                  )}
                >
                  <MapPin size={14} />
                  <span>Par Pays</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="country-filter" className="text-xs font-semibold text-[#94a3b8]">
                  Pays :
                </label>
                <select
                  id="country-filter"
                  value={selectedCountry}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className="bg-[#0f172a] border border-[#334155] rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
                >
                  {(leaderboard?.countries || []).length === 0 ? (
                    <option value="">Aucun pays enregistré</option>
                  ) : (
                    (leaderboard?.countries || []).map((c) => (
                      <option key={c.country} value={c.country}>
                        {c.country} ({c.members_count})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Podium Top 3 */}
            {topThree.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {topThree.map((entry, index) => {
                  const medalColors = [
                    'border-amber-400/50 bg-gradient-to-b from-amber-500/15 to-[#1e293b]',
                    'border-slate-300/40 bg-gradient-to-b from-slate-400/10 to-[#1e293b]',
                    'border-orange-500/40 bg-gradient-to-b from-orange-500/10 to-[#1e293b]',
                  ];
                  return (
                    <div
                      key={entry.id}
                      className={cn(
                        'rounded-2xl border p-5 flex flex-col items-center text-center relative overflow-hidden',
                        medalColors[index] || 'border-[#334155] bg-[#1e293b]',
                        entry.id === me?.id && 'ring-2 ring-[#38bdf8]',
                      )}
                    >
                      <AnimatedBubbles variant="subtle" accent={index === 0 ? 'amber' : 'blue'} />
                      <span className="relative px-2.5 py-0.5 rounded-full bg-[#0f172a] border border-[#334155] text-[11px] font-black text-amber-300 mb-3">
                        #{entry.rank}
                      </span>
                      <UserAvatar
                        name={entry.name}
                        profileImageUrl={entry.profile_image_url}
                        initials={getInitials(entry.name)}
                        className="relative w-14 h-14 rounded-2xl object-cover border border-[#334155] mb-3"
                        fallbackClassName="relative w-14 h-14 rounded-2xl bg-[#2563eb] text-white font-black text-base flex items-center justify-center mb-3 shrink-0"
                      />
                      <p className="relative text-sm font-bold text-white truncate max-w-full">
                        {entry.name}
                      </p>
                      <p className="relative text-[11px] text-[#94a3b8] mb-2">
                        {entry.country ? formatCountryDisplay(entry.country, null) : 'Communauté IT HUB'}
                      </p>
                      <div className="relative px-3 py-1 rounded-full bg-[#2563eb]/20 border border-[#2563eb]/40 text-xs font-black text-[#38bdf8] tabular-nums">
                        {entry.points} pts
                      </div>
                      <p className="relative text-[11px] text-[#94a3b8] mt-2">
                        {entry.badges_count} badge{entry.badges_count > 1 ? 's' : ''} · {entry.certifications_count} certif.
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Full Leaderboard Table */}
            <div className="bg-[#1e293b]/80 border border-[#334155] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#334155] flex items-center justify-between">
                <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                  {scope === 'global'
                    ? 'Classement Général'
                    : `Classement — ${selectedCountry || 'Tous les pays'}`}
                </h2>
                {countryLoading && (
                  <span className="text-xs text-[#38bdf8] font-semibold">Actualisation...</span>
                )}
              </div>

              {displayedEntries.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#94a3b8]">
                  Aucun participant trouvé pour ce classement.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-[#94a3b8] border-b border-[#334155]/70 bg-[#0f172a]/50">
                        <th className="px-5 py-3">Rang</th>
                        <th className="px-4 py-3">Membre</th>
                        <th className="px-4 py-3 hidden sm:table-cell">Pays</th>
                        <th className="px-4 py-3 text-center">Badges</th>
                        <th className="px-4 py-3 text-center hidden md:table-cell">Certif.</th>
                        <th className="px-5 py-3 text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#334155]/50">
                      {displayedEntries.map((entry) => {
                        const isMe = entry.id === me?.id;
                        return (
                          <tr
                            key={entry.id}
                            className={cn(
                              'transition-colors',
                              isMe ? 'bg-[#2563eb]/15' : 'hover:bg-[#0f172a]/40',
                            )}
                          >
                            <td className="px-5 py-3.5 font-mono font-black text-white tabular-nums">
                              #{entry.rank}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3 min-w-0">
                                <UserAvatar
                                  name={entry.name}
                                  profileImageUrl={entry.profile_image_url}
                                  initials={getInitials(entry.name)}
                                  className="w-9 h-9 rounded-xl object-cover border border-[#334155] shrink-0"
                                  fallbackClassName="w-9 h-9 rounded-xl bg-[#2563eb] text-white font-bold text-xs flex items-center justify-center shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-bold text-white truncate">
                                    {entry.name} {isMe && <span className="text-[#38bdf8]">(Vous)</span>}
                                  </p>
                                  {entry.badges?.length > 0 && (
                                    <div className="flex items-center gap-1 mt-0.5">
                                      {entry.badges.slice(0, 3).map((b) => (
                                        <span
                                          key={b.id}
                                          title={b.name}
                                          className="inline-flex items-center justify-center w-5 h-5 rounded-md border"
                                          style={{
                                            borderColor: `${b.color}55`,
                                            backgroundColor: `${b.color}22`,
                                            color: b.color,
                                          }}
                                        >
                                          <BadgeIcon icon={b.icon} size={11} />
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-[#94a3b8] hidden sm:table-cell">
                              {entry.country ? formatCountryDisplay(entry.country, null) : '—'}
                            </td>
                            <td className="px-4 py-3.5 text-center font-mono font-bold text-[#cbd5e1]">
                              {entry.badges_count}
                            </td>
                            <td className="px-4 py-3.5 text-center font-mono text-[#94a3b8] hidden md:table-cell">
                              {entry.certifications_count}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-black text-[#38bdf8] tabular-nums">
                              {entry.points} pts
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right column: Country breakdown chart + recent points */}
          <div className="space-y-6">
            <div className="bg-[#1e293b]/80 border border-[#334155] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp size={15} className="text-[#38bdf8]" />
                  <span>Top Pays (Points)</span>
                </h3>
              </div>
              <HorizontalBarChart
                items={countryBarItems}
                accentColor="#2563eb"
                emptyMessage="Aucun pays renseigné pour le moment."
              />
            </div>

            <div className="bg-[#1e293b]/80 border border-[#334155] rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Historique récent des points
              </h3>
              {(me?.recent_transactions || []).length === 0 ? (
                <p className="text-xs text-[#94a3b8] py-4 text-center">
                  Passez un quiz, laissez un avis ou votez pour gagner vos premiers points !
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(me?.recent_transactions || []).slice(0, 6).map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0f172a]/70 border border-[#334155]/70"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{tx.reason}</p>
                        <p className="text-[11px] text-[#64748b]">
                          {new Date(tx.created_at).toLocaleDateString('fr-FR')}
                        </p>
                      </div>
                      <span className="text-xs font-black text-emerald-400 tabular-nums shrink-0">
                        +{tx.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BADGES */}
      {activeTab === 'badges' && (
        <div className="space-y-6">
          <div className="bg-[#1e293b]/80 border border-[#334155] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <DonutProgressChart
              percentage={badgesCompletionPct}
              label="Progression des Badges"
              sublabel={`${me?.unlocked_badges_count ?? 0} badges débloqués sur ${me?.total_badges_count ?? 0} disponibles`}
              accentColor="#2563eb"
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#0f172a] border border-[#334155]">
                <p className="text-[#94a3b8]">Quiz tentés</p>
                <p className="text-lg font-black text-white tabular-nums mt-0.5">
                  {me?.metrics?.attempts_count ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#0f172a] border border-[#334155]">
                <p className="text-[#94a3b8]">Quiz réussis</p>
                <p className="text-lg font-black text-emerald-400 tabular-nums mt-0.5">
                  {me?.metrics?.quizzes_passed ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#0f172a] border border-[#334155]">
                <p className="text-[#94a3b8]">Avis & Votes</p>
                <p className="text-lg font-black text-[#38bdf8] tabular-nums mt-0.5">
                  {(me?.metrics?.feedback_count ?? 0) + (me?.metrics?.votes_count ?? 0)}
                </p>
              </div>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Badges débloqués ({unlockedBadges.length})
            </h2>
            {unlockedBadges.length === 0 ? (
              <div className="p-8 bg-[#1e293b]/60 border border-[#334155] rounded-2xl text-center text-sm text-[#94a3b8]">
                Aucun badge encore débloqué — relevez les défis ci-dessous pour gagner des points bonus !
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {unlockedBadges.map((badge) => (
                  <div
                    key={badge.id}
                    className="p-5 rounded-2xl bg-[#1e293b]/90 border border-[#38bdf8]/40 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
                          style={{
                            borderColor: `${badge.color}55`,
                            backgroundColor: `${badge.color}22`,
                            color: badge.color,
                          }}
                        >
                          <BadgeIcon icon={badge.icon} size={22} />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white">{badge.name}</h3>
                          <p className="text-[11px] text-emerald-400 font-semibold">
                            Débloqué {badge.unlocked_at ? `le ${new Date(badge.unlocked_at).toLocaleDateString('fr-FR')}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                        +{badge.points_reward} pts
                      </span>
                    </div>
                    <p className="text-xs text-[#cbd5e1] leading-relaxed">{badge.description}</p>
                    <p className="text-[11px] font-semibold text-[#38bdf8]">
                      Objectif : {formatBadgeRule(badge.criteria_type, badge.threshold_value)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#94a3b8]">
              À débloquer ({lockedBadges.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {lockedBadges.map((badge) => (
                <div
                  key={badge.id}
                  className="p-5 rounded-2xl bg-[#0f172a]/70 border border-[#334155] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#1e293b] border border-[#334155] text-[#64748b] flex items-center justify-center shrink-0">
                        <BadgeIcon icon={badge.icon} size={20} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#e2e8f0] flex items-center gap-1.5">
                          <span>{badge.name}</span>
                          <Lock size={12} className="text-[#64748b]" />
                        </h3>
                        <p className="text-[11px] text-[#94a3b8]">
                          {formatBadgeRule(badge.criteria_type, badge.threshold_value)}
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#2563eb]/15 border border-[#2563eb]/30 text-[10px] font-bold text-[#60a5fa]">
                      +{badge.points_reward} pts
                    </span>
                  </div>
                  <p className="text-xs text-[#94a3b8] leading-relaxed">{badge.description}</p>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-[#94a3b8]">
                      <span>Progression</span>
                      <span>
                        {badge.current_value ?? 0}/{badge.threshold_value} ({badge.progress_percentage ?? 0}%)
                      </span>
                    </div>
                    <div className="h-2 bg-[#1e293b] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#2563eb] rounded-full transition-all"
                        style={{ width: `${badge.progress_percentage ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: THEME POLLS */}
      {activeTab === 'polls' && (
        <div className="space-y-5">
          {polls.length === 0 ? (
            <div className="p-12 bg-[#1e293b]/70 border border-[#334155] rounded-2xl text-center space-y-2">
              <Vote size={28} className="mx-auto text-[#38bdf8]" />
              <p className="text-base font-bold text-white">Aucun vote de thème en cours</p>
              <p className="text-xs text-[#94a3b8]">
                L'équipe IT HUB publiera bientôt les prochains thèmes de Meet à soumettre au vote.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {polls.map((poll) => (
                <div
                  key={poll.id}
                  className="bg-[#1e293b]/85 border border-[#334155] rounded-2xl p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border',
                          poll.is_open
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-slate-700/50 text-slate-300 border-slate-600/50',
                        )}
                      >
                        <Clock size={12} />
                        {poll.is_open ? formatPollCountdown(poll.expiration_date) : 'Clôturé'}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#94a3b8]">
                        {poll.total_votes} vote{poll.total_votes > 1 ? 's' : ''}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-white">{poll.title}</h3>
                    {poll.description && (
                      <p className="text-xs text-[#94a3b8] leading-relaxed">{poll.description}</p>
                    )}
                  </div>

                  <div className="space-y-3">
                    {poll.options.map((opt) => {
                      const optId = opt.id || opt.title;
                      const isVoted = poll.user_voted_option_id === opt.id;
                      const isBusy = votingKey === `${poll.id}:${opt.id}`;
                      const pct = opt.percentage ?? 0;

                      return (
                        <button
                          key={optId}
                          type="button"
                          disabled={!poll.is_open || !opt.id || Boolean(votingKey)}
                          onClick={() => opt.id && handleVote(poll.id, opt.id)}
                          className={cn(
                            'w-full text-left p-3.5 rounded-xl border transition-all relative overflow-hidden disabled:cursor-not-allowed',
                            isVoted
                              ? 'border-[#38bdf8] bg-[#2563eb]/20'
                              : 'border-[#334155] bg-[#0f172a]/70 hover:border-[#38bdf8]/60',
                          )}
                        >
                          <div
                            className="absolute inset-y-0 left-0 bg-[#2563eb]/15 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                          <div className="relative flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white flex items-center gap-2">
                                {isVoted && <CheckCircle2 size={15} className="text-[#38bdf8] shrink-0" />}
                                <span className="truncate">{opt.title}</span>
                              </p>
                              {opt.description && (
                                <p className="text-[11px] text-[#94a3b8] mt-0.5 line-clamp-2">
                                  {opt.description}
                                </p>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-sm font-black text-white tabular-nums">
                                {isBusy ? '...' : `${pct}%`}
                              </span>
                              <p className="text-[10px] text-[#94a3b8] tabular-nums">
                                {opt.votes_count ?? 0} voix
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-[#334155]/60 flex items-center justify-between text-[11px] text-[#94a3b8]">
                    <span>Clôture : {new Date(poll.expiration_date).toLocaleString('fr-FR')}</span>
                    <span className="text-[#38bdf8] font-semibold">
                      {poll.user_voted_option_id ? 'Vous avez voté (+10 pts)' : 'Votez (+10 pts)'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
