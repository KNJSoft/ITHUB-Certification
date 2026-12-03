import React, { useEffect, useMemo, useState } from 'react';
import { adminService, quizService, studentService } from '../../api/services';
import {
  AdminFeedbackResponse,
  LeaderboardResponse,
  Quiz,
  ThemeOptionItem,
  ThemePollItem,
} from '../../api/types';
import { ConfirmModal } from '../../components/ConfirmModal';
import { UserAvatar } from '../../components/UserAvatar';
import { HorizontalBarChart } from '../../components/charts/StatsCharts';
import { formatPollCountdown, validateThemePollInput } from '../../utils/communityStats';
import {
  Vote,
  Trophy,
  MessageSquare,
  Plus,
  Edit2,
  Trash2,
  Clock,
  Star,
  Globe2,
  MapPin,
  X,
  CheckCircle2,
  PauseCircle,
} from 'lucide-react';
import { cn } from '../../lib/utils';

type AdminCommunityTab = 'polls' | 'leaderboard' | 'feedback';

interface PollFormState {
  title: string;
  description: string;
  expiration_date: string;
  is_active: boolean;
  options: Array<Pick<ThemeOptionItem, 'title' | 'description'>>;
}

function getDefaultExpirationInput(): string {
  const dt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export const AdminCommunity: React.FC = () => {
  const [tab, setTab] = useState<AdminCommunityTab>('polls');
  const [polls, setPolls] = useState<ThemePollItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [feedbackData, setFeedbackData] = useState<AdminFeedbackResponse | null>(null);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [lbScope, setLbScope] = useState<'global' | 'country'>('global');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  // Poll modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPoll, setEditingPoll] = useState<ThemePollItem | null>(null);
  const [pollForm, setPollForm] = useState<PollFormState>({
    title: '',
    description: '',
    expiration_date: getDefaultExpirationInput(),
    is_active: true,
    options: [
      { title: '', description: '' },
      { title: '', description: '' },
    ],
  });
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [pollToDelete, setPollToDelete] = useState<ThemePollItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = async () => {
    const [pollsRes, lbRes, fbRes, quizzesRes] = await Promise.all([
      adminService.getThemePolls(),
      studentService.getLeaderboard(),
      adminService.getFeedbackSummary(),
      quizService.getAdminQuizzes(),
    ]);
    setPolls(Array.isArray(pollsRes) ? pollsRes : []);
    setLeaderboard(lbRes);
    if (lbRes?.selected_country) setSelectedCountry(lbRes.selected_country);
    setFeedbackData(fbRes);
    setQuizzes(Array.isArray(quizzesRes) ? quizzesRes : quizzesRes?.results || []);
  };

  useEffect(() => {
    loadAll()
      .catch((err: any) => setError(err.message || 'Erreur lors du chargement des données communautaires'))
      .finally(() => setLoading(false));
  }, []);

  const handleFilterCountry = async (country: string) => {
    setSelectedCountry(country);
    setLbScope('country');
    try {
      const lbRes = await studentService.getLeaderboard(country);
      setLeaderboard(lbRes);
    } catch (err: any) {
      setError(err.message || 'Erreur lors du filtrage par pays');
    }
  };

  const handleFilterFeedbackQuiz = async (quizId: string) => {
    setSelectedQuizId(quizId);
    try {
      const fbRes = await adminService.getFeedbackSummary(quizId || undefined);
      setFeedbackData(fbRes);
    } catch (err: any) {
      setError(err.message || 'Erreur lors du chargement des avis');
    }
  };

  const openCreatePoll = () => {
    setEditingPoll(null);
    setModalError('');
    setPollForm({
      title: '',
      description: '',
      expiration_date: getDefaultExpirationInput(),
      is_active: true,
      options: [
        { title: '', description: '' },
        { title: '', description: '' },
      ],
    });
    setIsModalOpen(true);
  };

  const openEditPoll = (poll: ThemePollItem) => {
    setEditingPoll(poll);
    setModalError('');
    const localExp = poll.expiration_date
      ? new Date(poll.expiration_date).toISOString().slice(0, 16)
      : getDefaultExpirationInput();
    setPollForm({
      title: poll.title,
      description: poll.description || '',
      expiration_date: localExp,
      is_active: poll.is_active,
      options:
        poll.options.length >= 2
          ? poll.options.map((o) => ({ title: o.title, description: o.description || '' }))
          : [
              { title: poll.options[0]?.title || '', description: poll.options[0]?.description || '' },
              { title: '', description: '' },
            ],
    });
    setIsModalOpen(true);
  };

  const handleSavePoll = async () => {
    const validationErr = validateThemePollInput({
      title: pollForm.title,
      expirationDate: pollForm.expiration_date,
      options: pollForm.options,
    });
    if (validationErr) {
      setModalError(validationErr);
      return;
    }
    setSubmitting(true);
    setModalError('');
    try {
      const payload = {
        title: pollForm.title.trim(),
        description: pollForm.description.trim(),
        expiration_date: new Date(pollForm.expiration_date).toISOString(),
        is_active: pollForm.is_active,
        options: pollForm.options
          .map((o) => ({ title: o.title.trim(), description: (o.description || '').trim() }))
          .filter((o) => o.title),
      };
      if (editingPoll) {
        await adminService.updateThemePoll(editingPoll.id, payload);
        setBanner(`Sondage « ${payload.title} » mis à jour.`);
      } else {
        await adminService.createThemePoll(payload);
        setBanner(`Sondage « ${payload.title} » publié pour les étudiants.`);
      }
      setIsModalOpen(false);
      const pollsRes = await adminService.getThemePolls();
      setPolls(Array.isArray(pollsRes) ? pollsRes : []);
    } catch (err: any) {
      setModalError(err.message || 'Erreur lors de la sauvegarde du sondage');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePoll = async (poll: ThemePollItem) => {
    try {
      const updated = await adminService.updateThemePoll(poll.id, { is_active: !poll.is_active });
      setPolls((prev) => prev.map((p) => (p.id === poll.id ? updated : p)));
      setBanner(updated.is_active ? `Sondage « ${poll.title} » activé.` : `Sondage « ${poll.title} » désactivé.`);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la mise à jour');
    }
  };

  const handleDeletePoll = async () => {
    if (!pollToDelete) return;
    setDeleting(true);
    try {
      await adminService.deleteThemePoll(pollToDelete.id);
      setPolls((prev) => prev.filter((p) => p.id !== pollToDelete.id));
      setBanner(`Sondage « ${pollToDelete.title} » supprimé.`);
      setPollToDelete(null);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la suppression');
    } finally {
      setDeleting(false);
    }
  };

  const countryChartItems = useMemo(() => {
    return (leaderboard?.countries || []).slice(0, 8).map((c) => ({
      id: c.country,
      label: c.country,
      value: c.total_points,
      valueLabel: `${c.total_points} pts`,
      helper: `${c.members_count} membre${c.members_count > 1 ? 's' : ''} · ${c.certifications_count} certif.`,
      color: '#7c3aed',
    }));
  }, [leaderboard]);

  const ratingDistChartItems = useMemo(() => {
    const dist = feedbackData?.summary?.distribution || {};
    return ['5', '4', '3', '2', '1'].map((star) => {
      const count = dist[star] || 0;
      return {
        id: star,
        label: `${star} étoile${star !== '1' ? 's' : ''}`,
        value: count,
        valueLabel: `${count} avis`,
        color: Number(star) >= 4 ? '#10b981' : Number(star) === 3 ? '#f59e0b' : '#ef4444',
      };
    });
  }, [feedbackData]);

  const perQuizRatingItems = useMemo(() => {
    return (feedbackData?.per_quiz || []).slice(0, 6).map((q) => ({
      id: q.quiz_id,
      label: q.quiz_title,
      value: q.average_rating,
      valueLabel: `${q.average_rating}/5`,
      helper: `${q.reviews_count} avis`,
      color: '#a855f7',
    }));
  }, [feedbackData]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement communauté">
        <div className="h-12 w-72 bg-[#161f33] rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
          <div className="h-64 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#1e293b]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc]">
            Communauté, votes & avis
          </h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            Pilotez les votes de prochains thèmes Meet, suivez le classement par pays et analysez les retours étudiants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-[#0f1524] border border-[#1e293b] rounded-xl">
            {(
              [
                { id: 'polls', label: `Votes (${polls.length})`, icon: Vote },
                { id: 'leaderboard', label: 'Classement & pays', icon: Trophy },
                { id: 'feedback', label: `Avis (${feedbackData?.summary?.total_reviews ?? 0})`, icon: MessageSquare },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                    tab === t.id ? 'bg-[#7c3aed] text-white' : 'text-[#94a3b8] hover:text-white',
                  )}
                >
                  <Icon size={14} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'polls' && (
            <button
              type="button"
              onClick={openCreatePoll}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-semibold text-sm shadow-md shadow-[#7c3aed]/20 whitespace-nowrap shrink-0"
            >
              <Plus size={15} />
              <span>Nouveau sondage</span>
            </button>
          )}
        </div>
      </header>

      {error && (
        <div role="alert" className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {banner && (
        <div role="status" className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{banner}</span>
        </div>
      )}

      {/* TAB 1: THEME POLLS MANAGEMENT */}
      {tab === 'polls' && (
        <div className="space-y-6">
          {polls.length === 0 ? (
            <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-12 text-center space-y-3">
              <Vote size={28} className="mx-auto text-[#a78bfa]" />
              <h2 className="text-base font-semibold text-[#f8fafc]">Aucun vote créé</h2>
              <p className="text-xs text-[#94a3b8] max-w-md mx-auto">
                Créez un sondage avec au minimum 2 thèmes et une date d&apos;expiration pour laisser la communauté voter.
              </p>
              <button
                type="button"
                onClick={openCreatePoll}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-semibold text-xs"
              >
                <Plus size={15} />
                <span>Créer le premier vote</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {polls.map((poll) => (
                <div
                  key={poll.id}
                  className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => handleTogglePoll(poll)}
                          className={cn(
                            'inline-flex items-center gap-1 font-semibold',
                            poll.is_open ? 'text-emerald-400' : 'text-[#94a3b8]',
                          )}
                        >
                          {poll.is_open ? <CheckCircle2 size={13} /> : <PauseCircle size={13} />}
                          <span>{poll.is_open ? 'Ouvert' : poll.is_expired ? 'Expiré' : 'Inactif'}</span>
                        </button>
                        <span aria-hidden="true" className="text-[#334155]">·</span>
                        <span className="inline-flex items-center gap-1 text-[#a78bfa] font-mono tabular-nums">
                          <Clock size={12} />
                          {formatPollCountdown(poll.expiration_date)}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#f8fafc]">{poll.title}</h3>
                      {poll.description && (
                        <p className="text-xs text-[#94a3b8]">{poll.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditPoll(poll)}
                        aria-label={`Modifier ${poll.title}`}
                        className="p-2 rounded-lg bg-[#080b14] hover:bg-[#7c3aed] text-[#cbd5e1] hover:text-white border border-[#1e293b]"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPollToDelete(poll)}
                        aria-label={`Supprimer ${poll.title}`}
                        className="p-2 rounded-lg bg-[#080b14] hover:bg-red-600 text-[#94a3b8] hover:text-white border border-[#1e293b]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <HorizontalBarChart
                    items={poll.options.map((opt, idx) => ({
                      id: opt.id || `${idx}`,
                      label: opt.title,
                      value: opt.votes_count ?? 0,
                      valueLabel: `${opt.percentage ?? 0}% (${opt.votes_count ?? 0})`,
                      color: idx === 0 ? '#7c3aed' : idx === 1 ? '#a855f7' : '#6366f1',
                    }))}
                    maxOverride={Math.max(1, poll.total_votes)}
                    accentColor="#7c3aed"
                  />

                  <div className="pt-3 border-t border-[#1e293b] flex items-center justify-between text-xs text-[#94a3b8] font-mono tabular-nums">
                    <span>Expire le {new Date(poll.expiration_date).toLocaleString('fr-FR')}</span>
                    <span className="font-semibold text-[#c4b5fd]">{poll.total_votes} votes</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LEADERBOARD & COUNTRIES */}
      {tab === 'leaderboard' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 bg-[#0f1524] border border-[#1e293b] rounded-xl overflow-hidden">
            <div className="p-5 border-b border-[#1e293b] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-[#080b14] border border-[#1e293b] rounded-lg">
                <button
                  type="button"
                  onClick={() => setLbScope('global')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold',
                    lbScope === 'global' ? 'bg-[#7c3aed] text-white' : 'text-[#94a3b8] hover:text-white',
                  )}
                >
                  <Globe2 size={14} />
                  <span>Général</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLbScope('country')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold',
                    lbScope === 'country' ? 'bg-[#7c3aed] text-white' : 'text-[#94a3b8] hover:text-white',
                  )}
                >
                  <MapPin size={14} />
                  <span>Par pays</span>
                </button>
              </div>

              <select
                aria-label="Filtrer le classement par pays"
                value={selectedCountry}
                onChange={(e) => handleFilterCountry(e.target.value)}
                className="bg-[#080b14] border border-[#1e293b] rounded-lg px-3 py-2 text-xs font-semibold text-white"
              >
                {(leaderboard?.countries || []).map((c) => (
                  <option key={c.country} value={c.country}>
                    {c.country} ({c.members_count})
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs font-medium text-[#94a3b8] border-b border-[#1e293b]">
                    <th className="px-5 py-3">Rang</th>
                    <th className="px-4 py-3">Étudiant</th>
                    <th className="px-4 py-3">Pays</th>
                    <th className="px-4 py-3 text-center">Badges</th>
                    <th className="px-4 py-3 text-center">Certif.</th>
                    <th className="px-5 py-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]/80">
                  {(lbScope === 'global'
                    ? leaderboard?.global_leaderboard || []
                    : leaderboard?.country_leaderboard || []
                  ).map((entry) => (
                    <tr key={entry.id} className="hover:bg-[#7c3aed]/[0.04]">
                      <td className="px-5 py-3.5 font-mono font-bold text-white tabular-nums">#{entry.rank}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            name={entry.name}
                            profileImageUrl={entry.profile_image_url}
                            initials={getInitials(entry.name)}
                            className="w-8 h-8 rounded-lg object-cover border border-[#7c3aed]/30 shrink-0"
                            fallbackClassName="w-8 h-8 rounded-lg bg-[#7c3aed] text-white font-bold text-xs flex items-center justify-center shrink-0"
                          />
                          <span className="font-semibold text-white">{entry.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#94a3b8]">{entry.country || '—'}</td>
                      <td className="px-4 py-3.5 text-center font-mono tabular-nums font-semibold text-[#c4b5fd]">
                        {entry.badges_count}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono tabular-nums text-[#94a3b8]">
                        {entry.certifications_count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-[#a78bfa]">
                        {entry.points} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#f8fafc]">Performance par pays</h2>
            <HorizontalBarChart
              items={countryChartItems}
              accentColor="#7c3aed"
              emptyMessage="Aucune donnée par pays."
            />
          </div>
        </div>
      )}

      {/* TAB 3: RATINGS & COMMENTS */}
      {tab === 'feedback' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
              <p className="text-xs font-medium text-[#a78bfa]">Satisfaction globale</p>
              <div className="flex items-baseline gap-2.5">
                <span className="text-4xl font-bold text-white font-mono tabular-nums">
                  {feedbackData?.summary?.average_rating ?? 0}
                </span>
                <span className="text-sm text-[#94a3b8]">/ 5 étoiles</span>
              </div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={17}
                    className={cn(
                      star <= Math.round(feedbackData?.summary?.average_rating || 0)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-600',
                    )}
                  />
                ))}
              </div>
              <p className="text-xs text-[#94a3b8] font-mono tabular-nums">
                Basé sur {feedbackData?.summary?.total_reviews ?? 0} avis étudiants.
              </p>
            </div>

            <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
              <h2 className="text-sm font-semibold text-[#f8fafc]">Répartition des notes</h2>
              <HorizontalBarChart items={ratingDistChartItems} accentColor="#7c3aed" />
            </div>

            <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
              <h2 className="text-sm font-semibold text-[#f8fafc]">Moyenne par quiz</h2>
              <HorizontalBarChart
                items={perQuizRatingItems}
                maxOverride={5}
                accentColor="#a855f7"
                emptyMessage="Aucun quiz évalué pour le moment."
              />
            </div>
          </div>

          <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#f8fafc]">Commentaires récents des étudiants</h2>
              <select
                aria-label="Filtrer les commentaires par quiz"
                value={selectedQuizId}
                onChange={(e) => handleFilterFeedbackQuiz(e.target.value)}
                className="bg-[#080b14] border border-[#1e293b] rounded-lg px-3 py-2 text-xs font-semibold text-white"
              >
                <option value="">Tous les quiz</option>
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title}
                  </option>
                ))}
              </select>
            </div>

            {(feedbackData?.results || []).length === 0 ? (
              <p className="text-sm text-[#64748b] py-8 text-center">
                Aucun commentaire enregistré pour cette sélection.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(feedbackData?.results || []).map((fb) => (
                  <div
                    key={fb.id}
                    className="p-4 rounded-xl bg-[#080b14] border border-[#1e293b] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white">{fb.user_name}</p>
                        <p className="text-xs text-[#a78bfa]">
                          {fb.quiz_title}
                          {fb.user_country ? ` · ${fb.user_country}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={13}
                            className={cn(
                              s <= fb.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-600',
                            )}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-[#cbd5e1] leading-relaxed">
                      {fb.comment || 'Note sans commentaire écrit.'}
                    </p>
                    <p className="text-[11px] text-[#64748b] font-mono tabular-nums">
                      {new Date(fb.updated_at).toLocaleString('fr-FR')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Créer / Modifier Sondage */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="poll-modal-title"
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <div className="bg-[#0f1524] border border-[#1e293b] w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#1e293b] flex items-center justify-between">
              <div>
                <h2 id="poll-modal-title" className="text-lg font-bold text-[#f8fafc]">
                  {editingPoll ? 'Modifier le sondage' : 'Nouveau vote de thèmes'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  Proposez au minimum 2 thèmes et définissez une date d&apos;expiration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Fermer"
                className="p-2 rounded-lg text-[#94a3b8] hover:text-white hover:bg-[#1e293b]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {modalError && (
                <div className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-xs font-medium">
                  {modalError}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="poll-title" className="text-xs font-medium text-[#cbd5e1]">
                  Titre du sondage
                </label>
                <input
                  id="poll-title"
                  type="text"
                  placeholder="ex: Prochain Meet IT HUB — Décembre"
                  value={pollForm.title}
                  onChange={(e) => setPollForm({ ...pollForm, title: e.target.value })}
                  className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="poll-desc" className="text-xs font-medium text-[#cbd5e1]">
                  Contexte / Description
                </label>
                <textarea
                  id="poll-desc"
                  rows={2}
                  placeholder="Choisissez le sujet de notre prochaine session live..."
                  value={pollForm.description}
                  onChange={(e) => setPollForm({ ...pollForm, description: e.target.value })}
                  className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3.5 py-2.5 text-sm text-white resize-none focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="poll-expiration" className="text-xs font-medium text-[#cbd5e1]">
                    Date d&apos;expiration du vote
                  </label>
                  <input
                    id="poll-expiration"
                    type="datetime-local"
                    value={pollForm.expiration_date}
                    onChange={(e) => setPollForm({ ...pollForm, expiration_date: e.target.value })}
                    className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                  />
                </div>
                <div className="flex items-end">
                  <label className="w-full flex items-center gap-3 p-3 rounded-lg bg-[#080b14] border border-[#1e293b] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pollForm.is_active}
                      onChange={(e) => setPollForm({ ...pollForm, is_active: e.target.checked })}
                      className="w-4 h-4 accent-[#7c3aed]"
                    />
                    <span className="text-xs font-medium text-white">Sondage actif</span>
                  </label>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#1e293b]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    Thèmes proposés ({pollForm.options.length} · min 2)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPollForm({
                        ...pollForm,
                        options: [...pollForm.options, { title: '', description: '' }],
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-xs font-semibold"
                  >
                    + Ajouter un thème
                  </button>
                </div>

                {pollForm.options.map((opt, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-[#080b14] border border-[#1e293b] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#a78bfa]">
                        Thème {idx + 1}
                      </span>
                      {pollForm.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPollForm({
                              ...pollForm,
                              options: pollForm.options.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-xs font-medium text-red-400 hover:text-red-300"
                        >
                          Retirer
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder={`Titre du thème ${idx + 1} (ex: Docker & Kubernetes)`}
                      value={opt.title}
                      onChange={(e) => {
                        const next = [...pollForm.options];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setPollForm({ ...pollForm, options: next });
                      }}
                      className="w-full bg-[#0f1524] border border-[#1e293b] rounded-lg px-3 py-2 text-sm text-white"
                    />
                    <input
                      type="text"
                      placeholder="Précision facultative (outils, niveau, cas pratique...)"
                      value={opt.description || ''}
                      onChange={(e) => {
                        const next = [...pollForm.options];
                        next[idx] = { ...next[idx], description: e.target.value };
                        setPollForm({ ...pollForm, options: next });
                      }}
                      className="w-full bg-[#0f1524] border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-[#cbd5e1]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#1e293b] flex items-center justify-end gap-3 bg-[#0d1220]">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2.5 bg-[#080b14] border border-[#1e293b] text-[#cbd5e1] rounded-xl font-semibold text-sm"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSavePoll}
                className="px-5 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-semibold text-sm disabled:opacity-50"
              >
                {submitting ? 'Publication...' : editingPoll ? 'Mettre à jour' : 'Publier le vote'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(pollToDelete)}
        title="Supprimer ce sondage ?"
        message={`Voulez-vous vraiment supprimer le vote « ${pollToDelete?.title || ''} » ?`}
        confirmLabel="Supprimer"
        loading={deleting}
        onConfirm={handleDeletePoll}
        onCancel={() => setPollToDelete(null)}
      />
    </div>
  );
};
