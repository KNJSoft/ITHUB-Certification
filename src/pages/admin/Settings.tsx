import React, { useEffect, useState } from 'react';
import { adminService } from '../../api/services';
import { PlatformSettings } from '../../api/types';
import { Settings as SettingsIcon, Save, CheckCircle } from 'lucide-react';

export const AdminSettings: React.FC = () => {
  const [form, setForm] = useState<PlatformSettings>({
    platform_name: 'IT HUB Certification',
    support_email: 'support@ithub.bj',
    default_min_score_percentage: 80,
    default_max_attempts: 2,
    default_timer_minutes: 30,
    default_validity_hours: 24,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await adminService.getSettings();
        setForm({
          platform_name: data.platform_name || 'IT HUB Certification',
          support_email: data.support_email || 'support@ithub.bj',
          default_min_score_percentage: data.default_min_score_percentage ?? 80,
          default_max_attempts: data.default_max_attempts ?? 2,
          default_timer_minutes: data.default_timer_minutes ?? 30,
          default_validity_hours: data.default_validity_hours ?? 24,
          updated_at: data.updated_at,
        });
      } catch (err: any) {
        setError(err.message || 'Erreur lors du chargement des paramètres');
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const updated = await adminService.updateSettings({
        platform_name: form.platform_name.trim(),
        support_email: form.support_email.trim(),
        default_min_score_percentage: Math.min(100, Math.max(1, Number(form.default_min_score_percentage) || 80)),
        default_max_attempts: Math.max(1, Number(form.default_max_attempts) || 2),
        default_timer_minutes: Math.max(1, Number(form.default_timer_minutes) || 30),
        default_validity_hours: Math.max(1, Number(form.default_validity_hours) || 24),
      });
      setForm(updated);
      setSuccess('Paramètres enregistrés avec succès. Les prochains quiz utiliseront ces valeurs par défaut.');
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'enregistrement des paramètres");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-12 h-12 border-4 border-[#7c3aed] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#7c3aed]/15 rounded-lg border border-[#7c3aed]/25">
            <SettingsIcon className="text-[#a78bfa]" size={20} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase">
            Paramètres
          </h1>
        </div>
        <p className="text-[#94a3b8] text-sm sm:text-base font-medium">
          Configurez les paramètres globaux et les valeurs par défaut des nouveaux quiz.
        </p>
      </header>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
          <CheckCircle size={16} />
          <span>{success}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-[#0a0f1d] border border-[#7c3aed20] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6"
      >
        <div className="pb-4 border-b border-[#7c3aed15] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black text-white uppercase tracking-wider">
            Configuration de la plateforme
          </h2>
          {form.updated_at && (
            <span className="text-xs text-[#94a3b8]">
              Dernière mise à jour : {new Date(form.updated_at).toLocaleString('fr-FR')}
            </span>
          )}
        </div>

        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-platform-name" className="text-sm font-black text-white uppercase block">
                Nom de la plateforme
              </label>
              <p className="text-xs text-[#94a3b8]">Affiché dans les notifications et communications.</p>
            </div>
            <input
              id="settings-platform-name"
              type="text"
              required
              value={form.platform_name}
              onChange={(e) => setForm({ ...form, platform_name: e.target.value })}
              className="w-full sm:w-72 bg-[#0f172a] border border-[#7c3aed25] px-4 py-2.5 rounded-xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-support-email" className="text-sm font-black text-white uppercase block">
                Email de support
              </label>
              <p className="text-xs text-[#94a3b8]">Adresse de contact et de support technique.</p>
            </div>
            <input
              id="settings-support-email"
              type="email"
              required
              value={form.support_email}
              onChange={(e) => setForm({ ...form, support_email: e.target.value })}
              className="w-full sm:w-72 bg-[#0f172a] border border-[#7c3aed25] px-4 py-2.5 rounded-xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-min-score" className="text-sm font-black text-white uppercase block">
                Seuil de réussite par défaut (%)
              </label>
              <p className="text-xs text-[#94a3b8]">Score minimum requis lors de la création d'un quiz.</p>
            </div>
            <div className="relative w-24">
              <input
                id="settings-min-score"
                type="number"
                min={1}
                max={100}
                required
                value={form.default_min_score_percentage}
                onChange={(e) =>
                  setForm({
                    ...form,
                    default_min_score_percentage: Math.min(100, Math.max(1, parseInt(e.target.value, 10) || 1)),
                  })
                }
                className="w-full bg-[#0f172a] border border-[#7c3aed25] pl-3 pr-7 py-2.5 rounded-xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-center text-sm"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] font-black text-xs pointer-events-none">
                %
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-max-attempts" className="text-sm font-black text-white uppercase block">
                Tentatives par défaut
              </label>
              <p className="text-xs text-[#94a3b8]">Nombre d'essais pré-rempli pour chaque nouveau quiz.</p>
            </div>
            <input
              id="settings-max-attempts"
              type="number"
              min={1}
              required
              value={form.default_max_attempts}
              onChange={(e) =>
                setForm({
                  ...form,
                  default_max_attempts: Math.max(1, parseInt(e.target.value, 10) || 1),
                })
              }
              className="w-24 bg-[#0f172a] border border-[#7c3aed25] px-4 py-2.5 rounded-xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-center text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-timer" className="text-sm font-black text-white uppercase block">
                Durée par défaut (minutes)
              </label>
              <p className="text-xs text-[#94a3b8]">Chronomètre pré-rempli lors de la création d'un examen.</p>
            </div>
            <input
              id="settings-timer"
              type="number"
              min={1}
              required
              value={form.default_timer_minutes}
              onChange={(e) =>
                setForm({
                  ...form,
                  default_timer_minutes: Math.max(1, parseInt(e.target.value, 10) || 1),
                })
              }
              className="w-24 bg-[#0f172a] border border-[#7c3aed25] px-4 py-2.5 rounded-xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-center text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-validity" className="text-sm font-black text-white uppercase block">
                Validité par défaut (heures)
              </label>
              <p className="text-xs text-[#94a3b8]">Durée d'ouverture avant expiration automatique.</p>
            </div>
            <input
              id="settings-validity"
              type="number"
              min={1}
              required
              value={form.default_validity_hours}
              onChange={(e) =>
                setForm({
                  ...form,
                  default_validity_hours: Math.max(1, parseInt(e.target.value, 10) || 1),
                })
              }
              className="w-24 bg-[#0f172a] border border-[#7c3aed25] px-4 py-2.5 rounded-xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-center text-sm"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#7c3aed15] flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white px-7 py-3.5 rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-[#7c3aed]/25 disabled:opacity-50"
          >
            <Save size={15} />
            {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
          </button>
        </div>
      </form>
    </div>
  );
};
