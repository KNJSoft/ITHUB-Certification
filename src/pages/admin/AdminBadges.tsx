import React, { useEffect, useMemo, useState } from 'react';
import { adminService } from '../../api/services';
import { BadgeCriteriaType, BadgeItem } from '../../api/types';
import { BADGE_ICON_OPTIONS, BadgeIcon } from '../../components/BadgeIcon';
import { ConfirmModal } from '../../components/ConfirmModal';
import { HorizontalBarChart } from '../../components/charts/StatsCharts';
import {
  BADGE_CHALLENGE_PRESETS,
  BADGE_CRITERIA_CATALOG,
  BADGE_CRITERIA_CATEGORIES,
  BADGE_CRITERIA_MAP,
  BadgeChallengePreset,
  BadgeCriteriaCategoryId,
  filterBadgeCriteria,
  formatBadgeRule,
  getCriteriaCategoryLabel,
} from '../../utils/badgeCriteria';
import {
  Award,
  Check,
  CheckCircle2,
  Edit2,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';

const BADGE_COLOR_SWATCHES = [
  '#7c3aed',
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#f97316',
];

interface BadgeFormState {
  name: string;
  description: string;
  icon: string;
  color: string;
  criteria_type: BadgeCriteriaType;
  threshold_value: number;
  points_reward: number;
  is_active: boolean;
}

const DEFAULT_BADGE_FORM: BadgeFormState = {
  name: '',
  description: '',
  icon: 'award',
  color: '#7c3aed',
  criteria_type: 'quizzes_passed',
  threshold_value: 3,
  points_reward: 50,
  is_active: true,
};

export const AdminBadges: React.FC = () => {
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Grid filters
  const [gridSearch, setGridSearch] = useState('');
  const [gridCategory, setGridCategory] = useState<BadgeCriteriaCategoryId | 'all'>('all');

  // Create/Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBadge, setEditingBadge] = useState<BadgeItem | null>(null);
  const [form, setForm] = useState<BadgeFormState>(DEFAULT_BADGE_FORM);
  const [criteriaSearch, setCriteriaSearch] = useState('');
  const [criteriaCategory, setCriteriaCategory] = useState<BadgeCriteriaCategoryId | 'all'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const [badgeToDelete, setBadgeToDelete] = useState<BadgeItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncingPoints, setSyncingPoints] = useState(false);

  const loadBadges = async () => {
    const data = await adminService.getBadges();
    setBadges(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    loadBadges()
      .catch((err: any) => setError(err.message || 'Erreur lors du chargement des badges'))
      .finally(() => setLoading(false));
  }, []);

  const openCreate = () => {
    setEditingBadge(null);
    setForm(DEFAULT_BADGE_FORM);
    setCriteriaSearch('');
    setCriteriaCategory('all');
    setModalError('');
    setIsModalOpen(true);
  };

  const openEdit = (badge: BadgeItem) => {
    setEditingBadge(badge);
    const meta = BADGE_CRITERIA_MAP[badge.criteria_type];
    setForm({
      name: badge.name,
      description: badge.description,
      icon: badge.icon || 'award',
      color: badge.color || '#7c3aed',
      criteria_type: badge.criteria_type,
      threshold_value: badge.threshold_value,
      points_reward: badge.points_reward,
      is_active: badge.is_active !== false,
    });
    setCriteriaSearch('');
    setCriteriaCategory(meta?.category || 'all');
    setModalError('');
    setIsModalOpen(true);
  };

  const applyPreset = (preset: BadgeChallengePreset) => {
    const meta = BADGE_CRITERIA_MAP[preset.criteria_type];
    setForm((prev) => ({
      ...prev,
      name: preset.name,
      description: preset.description,
      icon: preset.icon,
      color: preset.color,
      criteria_type: preset.criteria_type,
      threshold_value: preset.threshold_value,
      points_reward: preset.points_reward,
    }));
    if (meta) {
      setCriteriaCategory(meta.category);
    }
    setCriteriaSearch('');
  };

  const handleSelectCriteria = (criteriaId: BadgeCriteriaType) => {
    const meta = BADGE_CRITERIA_MAP[criteriaId];
    setForm((prev) => {
      const nextThreshold = meta?.isBinary
        ? 1
        : !editingBadge && meta
          ? meta.defaultThreshold
          : prev.threshold_value;
      return {
        ...prev,
        criteria_type: criteriaId,
        threshold_value: Math.max(1, nextThreshold),
      };
    });
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.description.trim()) {
      setModalError('Veuillez saisir un nom et une description pour le badge.');
      return;
    }
    const selectedMeta = BADGE_CRITERIA_MAP[form.criteria_type];
    const safeThreshold = selectedMeta?.isBinary
      ? 1
      : Math.max(1, Number(form.threshold_value) || 1);

    setSubmitting(true);
    setModalError('');
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon,
        color: form.color,
        criteria_type: form.criteria_type,
        threshold_value: safeThreshold,
        points_reward: Math.max(0, Number(form.points_reward) || 0),
        is_active: form.is_active,
      };
      if (editingBadge) {
        await adminService.updateBadge(editingBadge.id, payload);
        setFeedback(`Badge « ${payload.name} » mis à jour.`);
      } else {
        await adminService.createBadge(payload);
        setFeedback(`Badge « ${payload.name} » créé et prêt à être débloqué par les étudiants.`);
      }
      setIsModalOpen(false);
      await loadBadges();
    } catch (err: any) {
      setModalError(err.message || 'Erreur lors de la sauvegarde du badge');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (badge: BadgeItem) => {
    setBusyId(badge.id);
    setError('');
    try {
      const updated = await adminService.updateBadge(badge.id, { is_active: badge.is_active === false });
      setBadges((prev) => prev.map((b) => (b.id === badge.id ? { ...b, ...updated } : b)));
      setFeedback(
        updated.is_active
          ? `Badge « ${badge.name} » activé.`
          : `Badge « ${badge.name} » désactivé.`,
      );
    } catch (err: any) {
      setError(err.message || 'Erreur lors du changement de statut');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!badgeToDelete) return;
    setDeleting(true);
    try {
      await adminService.deleteBadge(badgeToDelete.id);
      setBadges((prev) => prev.filter((b) => b.id !== badgeToDelete.id));
      setFeedback(`Badge « ${badgeToDelete.name} » supprimé.`);
      setBadgeToDelete(null);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la suppression du badge');
    } finally {
      setDeleting(false);
    }
  };

  const handleSyncPoints = async () => {
    setSyncingPoints(true);
    setError('');
    setFeedback('');
    try {
      const res = await adminService.syncPointsAndBadges();
      await loadBadges();
      setFeedback(
        res?.message ||
          `Synchronisation terminée : +${res?.points_added ?? 0} pts attribués sur ${res?.students_updated ?? 0} compte(s).`,
      );
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la synchronisation des points');
    } finally {
      setSyncingPoints(false);
    }
  };

  const statsSummary = useMemo(() => {
    const activeCount = badges.filter((b) => b.is_active !== false).length;
    const totalUnlocks = badges.reduce((acc, b) => acc + (b.unlocked_count || 0), 0);
    return { total: badges.length, active: activeCount, totalUnlocks };
  }, [badges]);

  const badgeUnlockChartItems = useMemo(() => {
    return [...badges]
      .sort((a, b) => (b.unlocked_count || 0) - (a.unlocked_count || 0))
      .slice(0, 8)
      .map((b) => ({
        id: b.id,
        label: b.name,
        value: b.unlocked_count || 0,
        valueLabel: `${b.unlocked_count || 0} débloqués`,
        helper: `+${b.points_reward} pts`,
        color: b.color || '#7c3aed',
      }));
  }, [badges]);

  const filteredBadges = useMemo(() => {
    const q = gridSearch.trim().toLowerCase();
    return badges.filter((b) => {
      const def = BADGE_CRITERIA_MAP[b.criteria_type];
      if (gridCategory !== 'all' && def?.category !== gridCategory) {
        return false;
      }
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        formatBadgeRule(b.criteria_type, b.threshold_value).toLowerCase().includes(q)
      );
    });
  }, [badges, gridSearch, gridCategory]);

  const filteredCriteria = useMemo(
    () => filterBadgeCriteria(criteriaSearch, criteriaCategory),
    [criteriaSearch, criteriaCategory],
  );

  const selectedCriteriaMeta = BADGE_CRITERIA_MAP[form.criteria_type];

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement des badges">
        <div className="h-12 w-72 bg-[#161f33] rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-60 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
          <div className="lg:col-span-2 h-60 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#1e293b]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc]">
            Badges & récompenses
          </h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            Configurez des défis variés ({BADGE_CRITERIA_CATALOG.length} conditions de déblocage disponibles) pour stimuler la progression.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={syncingPoints}
            onClick={handleSyncPoints}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0f1524] hover:bg-[#1e293b] text-[#c4b5fd] border border-[#1e293b] hover:border-[#7c3aed]/50 rounded-xl font-semibold text-xs sm:text-sm transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw size={14} className={syncingPoints ? 'animate-spin' : ''} />
            <span>{syncingPoints ? 'Synchronisation...' : 'Synchroniser anciens comptes'}</span>
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-semibold text-sm shadow-md shadow-[#7c3aed]/20 transition-colors whitespace-nowrap"
          >
            <Plus size={16} />
            <span>Ajouter un badge</span>
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {feedback && (
        <div role="status" className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{feedback}</span>
        </div>
      )}

      {/* KPIs + Unlock Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-4">
          <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#94a3b8]">Badges configurés</p>
              <p className="text-3xl font-bold text-white mt-1 font-mono tabular-nums">{statsSummary.total}</p>
            </div>
            <Award size={20} className="text-[#a78bfa]" />
          </div>
          <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#94a3b8]">Badges actifs</p>
              <p className="text-3xl font-bold text-emerald-400 mt-1 font-mono tabular-nums">
                {statsSummary.active}
              </p>
            </div>
            <Sparkles size={20} className="text-emerald-400" />
          </div>
          <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#94a3b8]">Attributions totales</p>
              <p className="text-3xl font-bold text-[#c4b5fd] mt-1 font-mono tabular-nums">
                {statsSummary.totalUnlocks}
              </p>
            </div>
            <Users size={20} className="text-[#a78bfa]" />
          </div>
        </div>

        <div className="lg:col-span-2 bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#f8fafc]">Badges les plus débloqués</h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Nombre d&apos;étudiants ayant déjà atteint chaque objectif.
            </p>
          </div>
          <HorizontalBarChart
            items={badgeUnlockChartItems}
            accentColor="#7c3aed"
            emptyMessage="Aucun badge débloqué pour le moment."
          />
        </div>
      </div>

      {/* Filter Bar for Badges Grid */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#0f1524] border border-[#1e293b] rounded-xl p-4">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" size={15} />
          <input
            type="search"
            aria-label="Rechercher un badge"
            placeholder="Rechercher un badge ou une condition..."
            value={gridSearch}
            onChange={(e) => setGridSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGridCategory('all')}
            className={cn(
              'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
              gridCategory === 'all'
                ? 'bg-[#7c3aed] text-white'
                : 'text-[#94a3b8] hover:text-white hover:bg-[#161f33]',
            )}
          >
            Tous ({badges.length})
          </button>
          {BADGE_CRITERIA_CATEGORIES.map((cat) => {
            const count = badges.filter((b) => BADGE_CRITERIA_MAP[b.criteria_type]?.category === cat.id).length;
            if (count === 0) return null;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setGridCategory(cat.id)}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
                  gridCategory === cat.id
                    ? 'bg-[#7c3aed] text-white'
                    : 'text-[#94a3b8] hover:text-white hover:bg-[#161f33]',
                )}
              >
                {cat.shortLabel} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Badges Grid */}
      {filteredBadges.length === 0 ? (
        <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
          Aucun badge ne correspond à ce filtre.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredBadges.map((badge) => (
            <div
              key={badge.id}
              className={cn(
                'bg-[#0f1524] border rounded-xl p-5 flex flex-col justify-between space-y-4 transition-colors',
                badge.is_active !== false ? 'border-[#1e293b] hover:border-[#7c3aed]/50' : 'border-[#1e293b]/60 opacity-70',
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
                      style={{
                        borderColor: `${badge.color}55`,
                        backgroundColor: `${badge.color}20`,
                        color: badge.color,
                      }}
                    >
                      <BadgeIcon icon={badge.icon} size={20} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-white text-sm truncate">{badge.name}</h3>
                      <div className="flex items-center gap-2 text-xs mt-0.5">
                        <span className="font-mono font-semibold text-[#a78bfa]">
                          +{badge.points_reward} pts bonus
                        </span>
                        <span className="text-[#475569]">·</span>
                        <span className="text-[#94a3b8]">{getCriteriaCategoryLabel(badge.criteria_type)}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === badge.id}
                    onClick={() => handleToggleActive(badge)}
                    className={cn(
                      'inline-flex items-center gap-1 text-xs font-semibold transition-colors shrink-0',
                      badge.is_active !== false ? 'text-emerald-400' : 'text-[#94a3b8]',
                    )}
                  >
                    {badge.is_active !== false ? <CheckCircle2 size={13} /> : <PauseCircle size={13} />}
                    <span>{badge.is_active !== false ? 'Actif' : 'Inactif'}</span>
                  </button>
                </div>

                <p className="text-xs text-[#94a3b8] leading-relaxed">{badge.description}</p>

                <div className="pt-3 border-t border-[#1e293b] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#cbd5e1] font-medium truncate">
                    {formatBadgeRule(badge.criteria_type, badge.threshold_value)}
                  </span>
                  <span className="font-mono font-semibold text-[#c4b5fd] tabular-nums shrink-0">
                    {badge.unlocked_count ?? 0} étudiant{(badge.unlocked_count ?? 0) > 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1e293b]">
                <button
                  type="button"
                  onClick={() => openEdit(badge)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080b14] hover:bg-[#7c3aed] text-[#cbd5e1] hover:text-white border border-[#1e293b] text-xs font-semibold transition-colors"
                >
                  <Edit2 size={13} />
                  <span>Modifier</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBadgeToDelete(badge)}
                  aria-label={`Supprimer ${badge.name}`}
                  className="p-2 rounded-lg bg-[#080b14] hover:bg-red-600 text-[#94a3b8] hover:text-white border border-[#1e293b] transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2-Panel Badge Challenge Studio Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="badge-modal-title"
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
        >
          <div className="bg-[#0f1524] border border-[#1e293b] w-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#1e293b] flex items-center justify-between gap-4">
              <div>
                <h2 id="badge-modal-title" className="text-lg font-bold text-white">
                  {editingBadge ? 'Modifier le badge' : 'Studio de badge & défi'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  Choisissez parmi {BADGE_CRITERIA_CATALOG.length} conditions de progression et personnalisez la récompense.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Fermer"
                className="p-2 rounded-lg text-[#94a3b8] hover:text-white hover:bg-[#1e293b] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mx-6 mt-4 bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-xs font-medium">
                {modalError}
              </div>
            )}

            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#1e293b]">
              {/* Left Panel: Visual Identity, Presets & Bonus */}
              <div className="lg:col-span-5 p-6 space-y-4">
                {/* Live Preview */}
                <div className="p-4 rounded-xl bg-[#080b14] border border-[#1e293b] flex items-center gap-3.5">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center border shrink-0"
                    style={{
                      borderColor: `${form.color}55`,
                      backgroundColor: `${form.color}20`,
                      color: form.color,
                    }}
                  >
                    <BadgeIcon icon={form.icon} size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">
                      {form.name.trim() || 'Nom du badge'}
                    </p>
                    <p className="text-xs text-[#94a3b8] truncate">
                      {formatBadgeRule(form.criteria_type, form.threshold_value)}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-[#a78bfa] shrink-0">
                    +{form.points_reward} pts
                  </span>
                </div>

                {!editingBadge && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-[#cbd5e1] block">
                      Modèles de défis rapides
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {BADGE_CHALLENGE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className="px-2.5 py-1 rounded-lg bg-[#080b14] hover:bg-[#7c3aed]/20 border border-[#1e293b] hover:border-[#7c3aed]/60 text-[11px] font-medium text-[#cbd5e1] hover:text-white transition-colors"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="badge-name" className="text-xs font-medium text-[#cbd5e1]">
                    Nom du badge
                  </label>
                  <input
                    id="badge-name"
                    type="text"
                    placeholder="ex: Speedrunner DevOps"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="badge-desc" className="text-xs font-medium text-[#cbd5e1]">
                    Description
                  </label>
                  <textarea
                    id="badge-desc"
                    rows={2}
                    placeholder="Expliquez le défi à relever pour débloquer ce badge..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="badge-points" className="text-xs font-medium text-[#cbd5e1]">
                      Points bonus accordés
                    </label>
                    <input
                      id="badge-points"
                      type="number"
                      min={0}
                      value={form.points_reward}
                      onChange={(e) =>
                        setForm({ ...form, points_reward: Math.max(0, parseInt(e.target.value, 10) || 0) })
                      }
                      className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3.5 py-2 text-sm text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-[#cbd5e1] block">Couleur</span>
                    <div className="flex items-center gap-2 pt-1.5">
                      {BADGE_COLOR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={`Couleur ${swatch}`}
                          onClick={() => setForm({ ...form, color: swatch })}
                          className={cn(
                            'w-6 h-6 rounded-full border-2 transition-transform',
                            form.color === swatch ? 'border-white scale-110' : 'border-transparent',
                          )}
                          style={{ backgroundColor: swatch }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[#cbd5e1] block">
                    Icône ({BADGE_ICON_OPTIONS.length})
                  </span>
                  <div className="grid grid-cols-5 gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {BADGE_ICON_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm({ ...form, icon: opt.id })}
                        className={cn(
                          'p-2 rounded-lg border flex flex-col items-center gap-1 text-[10px] font-medium transition-all',
                          form.icon === opt.id
                            ? 'bg-[#7c3aed]/25 border-[#7c3aed] text-white'
                            : 'bg-[#080b14] border-[#1e293b] text-[#94a3b8] hover:text-white',
                        )}
                      >
                        <BadgeIcon
                          icon={opt.id}
                          size={14}
                          style={{ color: form.icon === opt.id ? form.color : undefined }}
                        />
                        <span className="truncate max-w-full">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-3 p-3 rounded-lg bg-[#080b14] border border-[#1e293b] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="w-4 h-4 accent-[#7c3aed]"
                  />
                  <span className="text-xs font-medium text-white">
                    Badge actif et débloquable par les étudiants
                  </span>
                </label>
              </div>

              {/* Right Panel: 60 Categorized Challenge Conditions */}
              <div className="lg:col-span-7 p-6 flex flex-col space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[#a78bfa]">
                      Condition de déblocage ({filteredCriteria.length}/{BADGE_CRITERIA_CATALOG.length})
                    </h3>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      Sélectionnez le comportement suivi sur la plateforme puis ajustez le seuil.
                    </p>
                  </div>
                </div>

                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" size={15} />
                  <input
                    type="search"
                    aria-label="Rechercher une condition de déblocage"
                    placeholder="Filtrer : speedrun, série, cloud, 1er essai, podium, nuit..."
                    value={criteriaSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCriteriaSearch(val);
                      if (val.trim()) {
                        setCriteriaCategory('all');
                      }
                    }}
                    className="w-full pl-9 pr-3.5 py-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-sm text-white placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCriteriaCategory('all')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                      criteriaCategory === 'all'
                        ? 'bg-[#7c3aed] text-white'
                        : 'bg-[#080b14] border border-[#1e293b] text-[#94a3b8] hover:text-white',
                    )}
                  >
                    Toutes ({BADGE_CRITERIA_CATALOG.length})
                  </button>
                  {BADGE_CRITERIA_CATEGORIES.map((cat) => {
                    const catCount = BADGE_CRITERIA_CATALOG.filter((c) => c.category === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCriteriaCategory(cat.id)}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                          criteriaCategory === cat.id
                            ? 'bg-[#7c3aed] text-white'
                            : 'bg-[#080b14] border border-[#1e293b] text-[#94a3b8] hover:text-white',
                        )}
                      >
                        {cat.shortLabel} ({catCount})
                      </button>
                    );
                  })}
                </div>

                <div
                  role="radiogroup"
                  aria-label="Conditions de déblocage"
                  className="flex-1 min-h-[240px] max-h-[320px] overflow-y-auto space-y-2 pr-1"
                >
                  {filteredCriteria.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#64748b] bg-[#080b14] border border-[#1e293b] rounded-xl">
                      Aucune condition ne correspond à cette recherche.
                    </div>
                  ) : (
                    filteredCriteria.map((item) => {
                      const isSelected = form.criteria_type === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => handleSelectCriteria(item.id)}
                          className={cn(
                            'w-full text-left p-3 rounded-xl border transition-colors flex items-start justify-between gap-3',
                            isSelected
                              ? 'bg-[#7c3aed]/15 border-[#7c3aed] text-white'
                              : 'bg-[#080b14] border-[#1e293b] text-[#cbd5e1] hover:border-[#7c3aed]/50',
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-white">{item.label}</span>
                              <span className="text-[11px] text-[#94a3b8]">
                                · {getCriteriaCategoryLabel(item.id)}
                              </span>
                            </div>
                            <p className="text-xs text-[#94a3b8] mt-0.5 leading-snug">
                              {item.description}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 pt-0.5">
                            <span className="text-[11px] font-mono text-[#a78bfa]">{item.unit}</span>
                            <span
                              className={cn(
                                'w-4 h-4 rounded-full border flex items-center justify-center',
                                isSelected
                                  ? 'bg-[#7c3aed] border-[#7c3aed] text-white'
                                  : 'border-[#475569]',
                              )}
                            >
                              {isSelected && <Check size={11} />}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Selected Threshold Configuration Bar */}
                <div className="p-4 rounded-xl bg-[#080b14] border border-[#1e293b] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#c4b5fd]">
                      Règle active : {selectedCriteriaMeta?.label || form.criteria_type}
                    </p>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      {selectedCriteriaMeta?.isBinary
                        ? 'Condition validée automatiquement dès que l’étudiant remplit ce statut (seuil fixé à 1).'
                        : `L’étudiant débloque le badge lorsqu’il atteint le seuil ci-contre (${selectedCriteriaMeta?.unit || 'unités'}).`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label htmlFor="badge-threshold" className="text-xs font-medium text-[#cbd5e1] whitespace-nowrap">
                      Seuil requis
                    </label>
                    <input
                      id="badge-threshold"
                      type="number"
                      min={1}
                      max={selectedCriteriaMeta?.maxRecommended}
                      disabled={Boolean(selectedCriteriaMeta?.isBinary)}
                      value={selectedCriteriaMeta?.isBinary ? 1 : form.threshold_value}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          threshold_value: Math.max(1, parseInt(e.target.value, 10) || 1),
                        })
                      }
                      className="w-24 bg-[#0f1524] border border-[#1e293b] rounded-lg px-3 py-2 text-sm text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 disabled:opacity-60"
                    />
                  </div>
                </div>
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
                onClick={handleSave}
                className="px-5 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-semibold text-sm disabled:opacity-50"
              >
                {submitting ? 'Enregistrement...' : editingBadge ? 'Mettre à jour' : 'Créer le badge'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(badgeToDelete)}
        title="Supprimer ce badge ?"
        message={`Voulez-vous vraiment supprimer « ${badgeToDelete?.name || ''} » ?`}
        confirmLabel="Supprimer"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setBadgeToDelete(null)}
      />
    </div>
  );
};
