import React, { useEffect, useState } from 'react';
import { adminService } from '../../api/services';
import { PlatformSettings } from '../../api/types';
import { Save, CheckCircle } from 'lucide-react';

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
      <div className="max-w-4xl mx-auto space-y-6" aria-busy="true" aria-label="Chargement des paramètres">
        <div className="h-12 w-72 bg-[#161f33] rounded-lg animate-pulse" />
        <div className="h-96 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header className="pb-5 border-b border-[#1e293b]">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Paramètres
        </h1>
        <p className="text-[#94a3b8] text-sm mt-1">
          Configurez les paramètres globaux et les valeurs par défaut des nouveaux quiz.
        </p>
      </header>

      {error && (
        <div role="alert" className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {success && (
        <div role="status" className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2">
          <CheckCircle size={16} />
          <span>{success}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-6"
      >
        <div className="pb-4 border-b border-[#1e293b] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">Configuration de la plateforme</h2>
          {form.updated_at && (
            <span className="text-xs text-[#94a3b8] font-mono tabular-nums">
              Dernière mise à jour : {new Date(form.updated_at).toLocaleString('fr-FR')}
            </span>
          )}
        </div>

        <div className="divide-y divide-[#1e293b]">
          <div className="py-4 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-platform-name" className="text-sm font-semibold text-white block">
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
              className="w-full sm:w-72 bg-[#080b14] border border-[#1e293b] px-3.5 py-2.5 rounded-lg text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 text-sm"
            />
          </div>

          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-support-email" className="text-sm font-semibold text-white block">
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
              className="w-full sm:w-72 bg-[#080b14] border border-[#1e293b] px-3.5 py-2.5 rounded-lg text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 text-sm"
            />
          </div>

          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-min-score" className="text-sm font-semibold text-white block">
                Seuil de réussite par défaut (%)
              </label>
              <p className="text-xs text-[#94a3b8]">Score minimum requis lors de la création d&apos;un quiz.</p>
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
                className="w-full bg-[#080b14] border border-[#1e293b] pl-3 pr-7 py-2 rounded-lg text-white font-mono tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 text-center text-sm"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] text-xs pointer-events-none">
                %
              </span>
            </div>
          </div>

          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-max-attempts" className="text-sm font-semibold text-white block">
                Tentatives par défaut
              </label>
              <p className="text-xs text-[#94a3b8]">Nombre d&apos;essais pré-rempli pour chaque nouveau quiz.</p>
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
              className="w-24 bg-[#080b14] border border-[#1e293b] px-3 py-2 rounded-lg text-white font-mono tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 text-center text-sm"
            />
          </div>

          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-timer" className="text-sm font-semibold text-white block">
                Durée par défaut (minutes)
              </label>
              <p className="text-xs text-[#94a3b8]">Chronomètre pré-rempli lors de la création d&apos;un examen.</p>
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
              className="w-24 bg-[#080b14] border border-[#1e293b] px-3 py-2 rounded-lg text-white font-mono tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 text-center text-sm"
            />
          </div>

          <div className="py-4 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label htmlFor="settings-validity" className="text-sm font-semibold text-white block">
                Validité par défaut (heures)
              </label>
              <p className="text-xs text-[#94a3b8]">Durée d&apos;ouverture avant expiration automatique.</p>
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
              className="w-24 bg-[#080b14] border border-[#1e293b] px-3 py-2 rounded-lg text-white font-mono tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 text-center text-sm"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#1e293b] flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors shadow-md shadow-[#7c3aed]/20 disabled:opacity-50"
          >
            <Save size={15} />
            <span>{saving ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
