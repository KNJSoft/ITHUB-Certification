import React, { useEffect, useMemo, useState } from 'react';
import { adminService } from '../../api/services';
import { BadgeCriteriaType, BadgeItem } from '../../api/types';
import { BADGE_ICON_OPTIONS, BadgeIcon } from '../../components/BadgeIcon';
import { ConfirmModal } from '../../components/ConfirmModal';
import { HorizontalBarChart } from '../../components/charts/StatsCharts';
import { BADGE_CRITERIA_LABELS, formatBadgeRule } from '../../utils/communityStats';
import { Award, Edit2, Plus, Trash2, Users, Sparkles, X, CheckCircle2, RefreshCw } from 'lucide-react';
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
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-12 h-12 border-4 border-[#7c3aed] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#7c3aed]/15 rounded-lg border border-[#7c3aed]/25">
              <Award className="text-[#a78bfa]" size={20} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase">
              Badges & Récompenses
            </h1>
          </div>
          <p className="text-[#94a3b8] text-sm sm:text-base font-medium mt-1">
            Créez et configurez les badges que les étudiants débloquent au fil de leur progression.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={syncingPoints}
            onClick={handleSyncPoints}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#0a0f1d] hover:bg-[#7c3aed]/15 text-[#c4b5fd] border border-[#7c3aed45] rounded-xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-60"
          >
            <RefreshCw size={15} className={syncingPoints ? 'animate-spin' : ''} />
            <span>{syncingPoints ? 'Synchronisation...' : 'Synchroniser anciens comptes'}</span>
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#7c3aed]/25 transition-all active:scale-95"
          >
            <Plus size={16} />
            <span>Ajouter un Badge</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{feedback}</span>
        </div>
      )}

      {/* KPIs + Unlock Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-4">
          <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                Badges configurés
              </p>
              <p className="text-3xl font-black text-white mt-1 tabular-nums">{statsSummary.total}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#7c3aed]/15 text-[#a78bfa]">
              <Award size={20} />
            </div>
          </div>
          <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                Badges actifs
              </p>
              <p className="text-3xl font-black text-emerald-400 mt-1 tabular-nums">
                {statsSummary.active}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-400">
              <Sparkles size={20} />
            </div>
          </div>
          <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                Attributions totales
              </p>
              <p className="text-3xl font-black text-[#c4b5fd] mt-1 tabular-nums">
                {statsSummary.totalUnlocks}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-indigo-500/15 text-indigo-300">
              <Users size={20} />
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-black text-white uppercase tracking-tight">
              Badges les plus débloqués
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Nombre d'étudiants ayant déjà atteint chaque objectif.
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
              'bg-[#0a0f1d] border rounded-2xl p-5 flex flex-col justify-between space-y-4 transition-colors',
              badge.is_active !== false ? 'border-[#7c3aed25] hover:border-[#7c3aed60]' : 'border-slate-700/60 opacity-75',
            )}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center border shrink-0"
                    style={{
                      borderColor: `${badge.color}55`,
                      backgroundColor: `${badge.color}20`,
                      color: badge.color,
                    }}
                  >
                    <BadgeIcon icon={badge.icon} size={22} />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base">{badge.name}</h3>
                    <span className="text-[11px] font-bold text-[#a78bfa]">
                      +{badge.points_reward} pts bonus
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === badge.id}
                  onClick={() => handleToggleActive(badge)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors',
                    badge.is_active !== false
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'bg-slate-700/40 text-slate-300 border-slate-600/40',
                  )}
                >
                  {badge.is_active !== false ? 'Actif' : 'Inactif'}
                </button>
              </div>

              <p className="text-xs text-[#94a3b8] leading-relaxed">{badge.description}</p>

              <div className="p-3 rounded-xl bg-[#0f172a] border border-[#7c3aed15] flex items-center justify-between text-xs">
                <span className="text-[#cbd5e1] font-semibold">
                  {formatBadgeRule(badge.criteria_type, badge.threshold_value)}
                </span>
                <span className="font-mono font-bold text-[#c4b5fd]">
                  {badge.unlocked_count ?? 0} étudiant{(badge.unlocked_count ?? 0) > 1 ? 's' : ''}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#7c3aed15]">
              <button
                type="button"
                onClick={() => openEdit(badge)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0f172a] hover:bg-[#7c3aed] text-[#cbd5e1] hover:text-white border border-[#7c3aed20] text-xs font-bold transition-colors"
              >
                <Edit2 size={13} />
                <span>Modifier</span>
              </button>
              <button
                type="button"
                onClick={() => setBadgeToDelete(badge)}
                aria-label={`Supprimer ${badge.name}`}
                className="p-2 rounded-xl bg-[#0f172a] hover:bg-red-600 text-[#94a3b8] hover:text-white border border-[#7c3aed20] transition-colors"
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
          <div className="bg-[#0a0f1d] border border-[#7c3aed35] w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-[#7c3aed15] flex items-center justify-between">
              <div>
                <h2 id="badge-modal-title" className="text-lg font-black text-white uppercase tracking-tight">
                  {editingBadge ? 'Modifier le Badge' : 'Créer un Nouveau Badge'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  Les étudiants débloqueront automatiquement ce badge lorsque l'objectif est atteint.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-full bg-[#7c3aed15] text-[#c4b5fd] hover:bg-[#7c3aed] hover:text-white flex items-center justify-center transition-colors"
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
                <label htmlFor="badge-name" className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                  Nom du badge
                </label>
                <input
                  id="badge-name"
                  type="text"
                  placeholder="ex: Maître Cloud & DevOps"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-4 py-2.5 text-sm text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="badge-desc" className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                  Description
                </label>
                <textarea
                  id="badge-desc"
                  rows={2}
                  placeholder="Expliquez comment obtenir ce badge..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-4 py-2.5 text-sm text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="badge-criteria" className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                    Condition de déblocage
                  </label>
                  <select
                    id="badge-criteria"
                    value={form.criteria_type}
                    onChange={(e) => setForm({ ...form, criteria_type: e.target.value as BadgeCriteriaType })}
                    className="w-full bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-3 py-2.5 text-sm text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
                  >
                    {(Object.keys(BADGE_CRITERIA_LABELS) as BadgeCriteriaType[]).map((key) => (
                      <option key={key} value={key}>
                        {BADGE_CRITERIA_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="badge-threshold" className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                    Seuil requis
                  </label>
                  <input
                    id="badge-threshold"
                    type="number"
                    min={1}
                    value={form.threshold_value}
                    onChange={(e) => setForm({ ...form, threshold_value: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                    className="w-full bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-3 py-2.5 text-sm text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="badge-points" className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8]">
                    Points bonus accordés
                  </label>
                  <input
                    id="badge-points"
                    type="number"
                    min={0}
                    value={form.points_reward}
                    onChange={(e) => setForm({ ...form, points_reward: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                    className="w-full bg-[#0f172a] border border-[#7c3aed25] rounded-xl px-3 py-2.5 text-sm text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8] block">
                    Couleur du badge
                  </span>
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
                <span className="text-[10px] font-black uppercase tracking-widest text-[#94a3b8] block">
                  Icône
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {BADGE_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setForm({ ...form, icon: opt.id })}
                      className={cn(
                        'p-2.5 rounded-xl border flex flex-col items-center gap-1 text-[10px] font-bold transition-all',
                        form.icon === opt.id
                          ? 'bg-[#7c3aed]/25 border-[#7c3aed] text-white'
                          : 'bg-[#0f172a] border-[#7c3aed20] text-[#94a3b8] hover:text-white',
                      )}
                    >
                      <BadgeIcon icon={opt.id} size={16} style={{ color: form.icon === opt.id ? form.color : undefined }} />
                      <span className="truncate max-w-full">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-3 p-3 rounded-xl bg-[#0f172a] border border-[#7c3aed20] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="w-4 h-4 accent-[#7c3aed]"
                />
                <span className="text-sm font-bold text-white">Badge actif et débloquable par les étudiants</span>
              </label>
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
                onClick={handleSave}
                className="flex-[2] py-3 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-lg shadow-[#7c3aed]/20 disabled:opacity-50"
              >
                {submitting ? 'Enregistrement...' : editingBadge ? 'Mettre à jour' : 'Créer le Badge'}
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
