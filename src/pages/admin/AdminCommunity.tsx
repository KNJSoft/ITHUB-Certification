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
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-12 h-12 border-4 border-[#7c3aed] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#7c3aed]/15 rounded-lg border border-[#7c3aed]/25">
              <Vote className="text-[#a78bfa]" size={20} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase">
              Communauté, Votes & Avis
            </h1>
          </div>
          <p className="text-[#94a3b8] text-sm sm:text-base font-medium mt-1">
            Pilotez les votes de prochains thèmes, suivez le classement par pays et analysez les retours étudiants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-[#0a0f1d] border border-[#7c3aed25] rounded-xl">
            {(
              [
                { id: 'polls', label: `Votes (${polls.length})`, icon: Vote },
                { id: 'leaderboard', label: 'Classement & Pays', icon: Trophy },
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
                    'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-colors',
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
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#7c3aed]/25"
            >
              <Plus size={15} />
              <span>Nouveau Sondage</span>
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {banner && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{banner}</span>
        </div>
      )}

      {/* TAB 1: THEME POLLS MANAGEMENT */}
      {tab === 'polls' && (
        <div className="space-y-6">
          {polls.length === 0 ? (
            <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-12 text-center space-y-3">
              <Vote size={30} className="mx-auto text-[#a78bfa]" />
              <h2 className="text-lg font-black text-white uppercase">Aucun vote créé</h2>
              <p className="text-xs text-[#94a3b8] max-w-md mx-auto">
                Créez un sondage avec au minimum 2 thèmes et une date d'expiration pour laisser la communauté voter.
              </p>
              <button
                type="button"
                onClick={openCreatePoll}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#7c3aed] text-white rounded-xl font-black text-xs uppercase tracking-widest"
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
                  className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-6 space-y-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePoll(poll)}
                          className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border',
                            poll.is_open
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : 'bg-slate-700/50 text-slate-300 border-slate-600/50',
                          )}
                        >
                          {poll.is_open ? 'Ouvert' : poll.is_expired ? 'Expiré' : 'Inactif'}
                        </button>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#a78bfa] font-semibold">
                          <Clock size={12} />
                          {formatPollCountdown(poll.expiration_date)}
                        </span>
                      </div>
                      <h3 className="text-lg font-black text-white">{poll.title}</h3>
                      {poll.description && (
                        <p className="text-xs text-[#94a3b8]">{poll.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditPoll(poll)}
                        aria-label={`Modifier ${poll.title}`}
                        className="p-2 rounded-xl bg-[#0f172a] hover:bg-[#7c3aed] text-[#cbd5e1] hover:text-white border border-[#7c3aed20]"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPollToDelete(poll)}
                        aria-label={`Supprimer ${poll.title}`}
                        className="p-2 rounded-xl bg-[#0f172a] hover:bg-red-600 text-[#94a3b8] hover:text-white border border-[#7c3aed20]"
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

                  <div className="pt-2 border-t border-[#7c3aed15] flex items-center justify-between text-[11px] text-[#94a3b8]">
                    <span>Expiration : {new Date(poll.expiration_date).toLocaleString('fr-FR')}</span>
                    <span className="font-mono font-bold text-[#c4b5fd]">{poll.total_votes} votes</span>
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
          <div className="xl:col-span-2 bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#7c3aed15] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-[#0f172a] border border-[#7c3aed20] rounded-xl">
                <button
                  type="button"
                  onClick={() => setLbScope('global')}
                  className={cn(
                    'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold',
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
                    'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold',
                    lbScope === 'country' ? 'bg-[#7c3aed] text-white' : 'text-[#94a3b8] hover:text-white',
                  )}
                >
                  <MapPin size={14} />
                  <span>Par Pays</span>
                </button>
              </div>

              <select
                aria-label="Filtrer le classement par pays"
                value={selectedCountry}
                onChange={(e) => handleFilterCountry(e.target.value)}
                className="bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-3 py-2 text-xs font-bold text-white"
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
                  <tr className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8] border-b border-[#7c3aed15]">
                    <th className="px-5 py-3">Rang</th>
                    <th className="px-4 py-3">Étudiant</th>
                    <th className="px-4 py-3">Pays</th>
                    <th className="px-4 py-3 text-center">Badges</th>
                    <th className="px-4 py-3 text-center">Certif.</th>
                    <th className="px-5 py-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#7c3aed10]">
                  {(lbScope === 'global'
                    ? leaderboard?.global_leaderboard || []
                    : leaderboard?.country_leaderboard || []
                  ).map((entry) => (
                    <tr key={entry.id} className="hover:bg-[#7c3aed08]">
                      <td className="px-5 py-3.5 font-mono font-black text-white">#{entry.rank}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            name={entry.name}
                            profileImageUrl={entry.profile_image_url}
                            initials={getInitials(entry.name)}
                            className="w-9 h-9 rounded-xl object-cover border border-[#7c3aed30] shrink-0"
                            fallbackClassName="w-9 h-9 rounded-xl bg-[#7c3aed] text-white font-bold text-xs flex items-center justify-center shrink-0"
                          />
                          <span className="font-bold text-white">{entry.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#94a3b8]">{entry.country || '—'}</td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold text-[#c4b5fd]">
                        {entry.badges_count}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono text-[#94a3b8]">
                        {entry.certifications_count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-black text-[#a78bfa]">
                        {entry.points} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-black text-white uppercase tracking-tight">
              Performance par Pays
            </h2>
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
            <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-6 space-y-4">
              <p className="text-xs font-black uppercase tracking-widest text-[#a78bfa]">
                Satisfaction Globale
              </p>
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-black text-white tabular-nums">
                  {feedbackData?.summary?.average_rating ?? 0}
                </span>
                <span className="text-sm text-[#94a3b8]">/ 5 étoiles</span>
              </div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={18}
                    className={cn(
                      star <= Math.round(feedbackData?.summary?.average_rating || 0)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-600',
                    )}
                  />
                ))}
              </div>
              <p className="text-xs text-[#94a3b8]">
                Basé sur {feedbackData?.summary?.total_reviews ?? 0} avis étudiants.
              </p>
            </div>

            <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-6 space-y-4">
              <h2 className="text-sm font-black text-white uppercase tracking-tight">
                Répartition des notes
              </h2>
              <HorizontalBarChart items={ratingDistChartItems} accentColor="#7c3aed" />
            </div>

            <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-6 space-y-4">
              <h2 className="text-sm font-black text-white uppercase tracking-tight">
                Moyenne par Quiz
              </h2>
              <HorizontalBarChart
                items={perQuizRatingItems}
                maxOverride={5}
                accentColor="#a855f7"
                emptyMessage="Aucun quiz évalué pour le moment."
              />
            </div>
          </div>

          <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-black text-white uppercase tracking-tight">
                Commentaires récents des étudiants
              </h2>
              <select
                aria-label="Filtrer les commentaires par quiz"
                value={selectedQuizId}
                onChange={(e) => handleFilterFeedbackQuiz(e.target.value)}
                className="bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-3 py-2 text-xs font-bold text-white"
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
                    className="p-4 rounded-xl bg-[#0f172a]/80 border border-[#7c3aed15] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{fb.user_name}</p>
                        <p className="text-[11px] text-[#a78bfa] font-semibold">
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
                    <p className="text-[10px] text-[#64748b]">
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
          <div className="bg-[#0a0f1d] border border-[#7c3aed35] w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-[#7c3aed15] flex items-center justify-between">
              <div>
                <h2 id="poll-modal-title" className="text-lg font-black text-white uppercase tracking-tight">
                  {editingPoll ? 'Modifier le Sondage' : 'Nouveau Vote de Thèmes'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  Proposez au minimum 2 thèmes et définissez une date d'expiration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-full bg-[#7c3aed15] text-[#c4b5fd] hover:bg-[#7c3aed] hover:text-white flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {modalError && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-xs font-medium">
                  {modalError}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="poll-title" className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                  Titre du sondage
                </label>
                <input
                  id="poll-title"
                  type="text"
                  placeholder="ex: Prochain Meet IT HUB — Décembre"
                  value={pollForm.title}
                  onChange={(e) => setPollForm({ ...pollForm, title: e.target.value })}
                  className="w-full bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-4 py-2.5 text-sm text-white font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="poll-desc" className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                  Contexte / Description
                </label>
                <textarea
                  id="poll-desc"
                  rows={2}
                  placeholder="Choisissez le sujet de notre prochaine session live..."
                  value={pollForm.description}
                  onChange={(e) => setPollForm({ ...pollForm, description: e.target.value })}
                  className="w-full bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-4 py-2.5 text-sm text-white font-medium resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="poll-expiration" className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                    Date d'expiration du vote
                  </label>
                  <input
                    id="poll-expiration"
                    type="datetime-local"
                    value={pollForm.expiration_date}
                    onChange={(e) => setPollForm({ ...pollForm, expiration_date: e.target.value })}
                    className="w-full bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-3 py-2.5 text-sm text-white font-semibold"
                  />
                </div>
                <div className="flex items-end">
                  <label className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#0f172a] border border-[#7c3aed20] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pollForm.is_active}
                      onChange={(e) => setPollForm({ ...pollForm, is_active: e.target.checked })}
                      className="w-4 h-4 accent-[#7c3aed]"
                    />
                    <span className="text-xs font-bold text-white">Sondage actif</span>
                  </label>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#7c3aed15]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-widest text-white">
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
                    className="px-3 py-1.5 rounded-lg bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-xs font-bold"
                  >
                    + Ajouter un thème
                  </button>
                </div>

                {pollForm.options.map((opt, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-[#0f172a] border border-[#7c3aed20] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase text-[#a78bfa]">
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
                          className="text-xs font-bold text-red-400 hover:text-red-300"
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
                      className="w-full bg-[#0a0f1d] border border-[#7c3aed20] rounded-lg px-3 py-2 text-sm text-white font-semibold"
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
                      className="w-full bg-[#0a0f1d] border border-[#7c3aed20] rounded-lg px-3 py-1.5 text-xs text-[#cbd5e1]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 border-t border-[#7c3aed15] flex gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-3 bg-[#0f172a] border border-[#7c3aed20] text-[#cbd5e1] rounded-xl font-black uppercase tracking-widest text-xs"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSavePoll}
                className="flex-[2] py-3 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-lg shadow-[#7c3aed]/20 disabled:opacity-50"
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
