import React, { useEffect, useMemo, useState } from 'react';
import { adminService } from '../../api/services';
import { BadgeCriteriaType, BadgeItem } from '../../api/types';
import { BADGE_ICON_OPTIONS, BadgeIcon } from '../../components/BadgeIcon';
import { ConfirmModal } from '../../components/ConfirmModal';
import { HorizontalBarChart } from '../../components/charts/StatsCharts';
import { BADGE_CRITERIA_LABELS, formatBadgeRule } from '../../utils/communityStats';
import { Award, Edit2, Plus, Trash2, Users, Sparkles, X, CheckCircle2, RefreshCw, PauseCircle } from 'lucide-react';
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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBadge, setEditingBadge] = useState<BadgeItem | null>(null);
  const [form, setForm] = useState<BadgeFormState>(DEFAULT_BADGE_FORM);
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
    setModalError('');
    setIsModalOpen(true);
  };

  const openEdit = (badge: BadgeItem) => {
    setEditingBadge(badge);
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
    setModalError('');
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.description.trim()) {
      setModalError('Veuillez saisir un nom et une description pour le badge.');
      return;
    }
    setSubmitting(true);
    setModalError('');
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon,
        color: form.color,
        criteria_type: form.criteria_type,
        threshold_value: Math.max(1, Number(form.threshold_value) || 1),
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
            Créez et configurez les badges débloqués automatiquement par les étudiants.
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

      {/* Badges Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {badges.map((badge) => (
          <div
            key={badge.id}
            className={cn(
              'bg-[#0f1524] border rounded-xl p-5 flex flex-col justify-between space-y-4 transition-colors',
              badge.is_active !== false ? 'border-[#1e293b] hover:border-[#7c3aed]/50' : 'border-[#1e293b]/60 opacity-70',
            )}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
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
                  <div>
                    <h3 className="font-semibold text-white text-sm">{badge.name}</h3>
                    <span className="text-xs font-mono font-semibold text-[#a78bfa]">
                      +{badge.points_reward} pts bonus
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === badge.id}
                  onClick={() => handleToggleActive(badge)}
                  className={cn(
                    'inline-flex items-center gap-1 text-xs font-semibold transition-colors',
                    badge.is_active !== false ? 'text-emerald-400' : 'text-[#94a3b8]',
                  )}
                >
                  {badge.is_active !== false ? <CheckCircle2 size={13} /> : <PauseCircle size={13} />}
                  <span>{badge.is_active !== false ? 'Actif' : 'Inactif'}</span>
                </button>
              </div>

              <p className="text-xs text-[#94a3b8] leading-relaxed">{badge.description}</p>

              <div className="pt-3 border-t border-[#1e293b] flex items-center justify-between text-xs">
                <span className="text-[#cbd5e1] font-medium">
                  {formatBadgeRule(badge.criteria_type, badge.threshold_value)}
                </span>
                <span className="font-mono font-semibold text-[#c4b5fd] tabular-nums">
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

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="badge-modal-title"
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <div className="bg-[#0f1524] border border-[#1e293b] w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#1e293b] flex items-center justify-between">
              <div>
                <h2 id="badge-modal-title" className="text-lg font-bold text-white">
                  {editingBadge ? 'Modifier le badge' : 'Créer un nouveau badge'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  Les étudiants débloqueront automatiquement ce badge lorsque l&apos;objectif est atteint.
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

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {modalError && (
                <div className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-xs font-medium">
                  {modalError}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="badge-name" className="text-xs font-medium text-[#cbd5e1]">
                  Nom du badge
                </label>
                <input
                  id="badge-name"
                  type="text"
                  placeholder="ex: Maître Cloud & DevOps"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="badge-desc" className="text-xs font-medium text-[#cbd5e1]">
                  Description
                </label>
                <textarea
                  id="badge-desc"
                  rows={2}
                  placeholder="Expliquez comment obtenir ce badge..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="badge-criteria" className="text-xs font-medium text-[#cbd5e1]">
                    Condition de déblocage
                  </label>
                  <select
                    id="badge-criteria"
                    value={form.criteria_type}
                    onChange={(e) => setForm({ ...form, criteria_type: e.target.value as BadgeCriteriaType })}
                    className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                  >
                    {(Object.keys(BADGE_CRITERIA_LABELS) as BadgeCriteriaType[]).map((key) => (
                      <option key={key} value={key}>
                        {BADGE_CRITERIA_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="badge-threshold" className="text-xs font-medium text-[#cbd5e1]">
                    Seuil requis
                  </label>
                  <input
                    id="badge-threshold"
                    type="number"
                    min={1}
                    value={form.threshold_value}
                    onChange={(e) => setForm({ ...form, threshold_value: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                    className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3 py-2.5 text-sm text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                  />
                </div>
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
                    onChange={(e) => setForm({ ...form, points_reward: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                    className="w-full bg-[#080b14] border border-[#1e293b] rounded-lg px-3 py-2.5 text-sm text-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[#cbd5e1] block">Couleur du badge</span>
                  <div className="flex items-center gap-2 pt-1.5">
                    {BADGE_COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={`Couleur ${swatch}`}
                        onClick={() => setForm({ ...form, color: swatch })}
                        className={cn(
                          'w-7 h-7 rounded-full border-2 transition-transform',
                          form.color === swatch ? 'border-white scale-110' : 'border-transparent',
                        )}
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#cbd5e1] block">Icône</span>
                <div className="grid grid-cols-5 gap-2">
                  {BADGE_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setForm({ ...form, icon: opt.id })}
                      className={cn(
                        'p-2.5 rounded-lg border flex flex-col items-center gap-1 text-[11px] font-medium transition-all',
                        form.icon === opt.id
                          ? 'bg-[#7c3aed]/25 border-[#7c3aed] text-white'
                          : 'bg-[#080b14] border-[#1e293b] text-[#94a3b8] hover:text-white',
                      )}
                    >
                      <BadgeIcon icon={opt.id} size={15} style={{ color: form.icon === opt.id ? form.color : undefined }} />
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
                <span className="text-xs font-medium text-white">Badge actif et débloquable par les étudiants</span>
              </label>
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
