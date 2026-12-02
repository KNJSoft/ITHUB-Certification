import React, { useEffect, useState } from 'react';
import { Globe2, MapPin, CheckCircle2, AlertTriangle, Loader2, ArrowRight } from 'lucide-react';
import { authService } from '../api/services';
import { useAuthStore } from '../store/authStore';
import { findCountryByNameOrCode, formatCountryDisplay } from '../utils/countries';
import { detectUserCountry } from '../utils/geolocation';
import { CountrySelect } from './CountrySelect';
import { AnimatedBubbles } from './AnimatedBubbles';

type OnboardingMode = 'detecting' | 'detected' | 'manual_required';

export const CountryOnboardingModal: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const [mode, setMode] = useState<OnboardingMode>('detecting');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedCode, setSelectedCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const existing = findCountryByNameOrCode(user?.country, user?.country_code);
    if (existing) {
      setSelectedCountry(existing.name);
      setSelectedCode(existing.code);
      setMode('detected');
      return () => {
        active = false;
      };
    }

    if (user?.country?.trim()) {
      setSelectedCountry(user.country.trim());
      setSelectedCode(user.country_code || '');
      setMode('detected');
      return () => {
        active = false;
      };
    }

    // No saved country yet -> attempt automatic IP geolocation once
    setMode('detecting');
    detectUserCountry()
      .then(async (detected) => {
        if (!active) return;
        if (detected) {
          setSelectedCountry(detected.name);
          setSelectedCode(detected.code);
          setMode('detected');
          try {
            const updated = await authService.updateProfile({
              country: detected.name,
              country_code: detected.code,
            });
            if (active && updated) {
              updateUser(updated);
              localStorage.setItem('user', JSON.stringify(updated));
            }
          } catch {
            // Even if background save fails, user can confirm via the form submit
          }
        } else {
          setMode('manual_required');
        }
      })
      .catch(() => {
        if (active) setMode('manual_required');
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  if (!user || user.role !== 'student' || user.country_confirmed !== false) {
    return null;
  }

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCountry.trim()) {
      setError('Veuillez sélectionner votre pays pour continuer.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const resolved = findCountryByNameOrCode(selectedCountry, selectedCode);
      const finalName = resolved ? resolved.name : selectedCountry.trim();
      const finalCode = resolved ? resolved.code : selectedCode.trim().toUpperCase();

      const updatedUser = await authService.updateProfile({
        country: finalName,
        country_code: finalCode || undefined,
        country_confirmed: true,
      });

      const merged = {
        ...user,
        ...(updatedUser || {}),
        country: updatedUser?.country || finalName,
        country_code: updatedUser?.country_code || finalCode,
        country_confirmed: true,
      };
      updateUser(merged);
      localStorage.setItem('user', JSON.stringify(merged));
    } catch (err: any) {
      setError(err.message || "Impossible d'enregistrer votre pays. Veuillez réessayer.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="country-onboarding-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-[#020617]/85 backdrop-blur-md"
    >
      <div className="relative overflow-hidden w-full max-w-lg rounded-3xl bg-gradient-to-br from-[#1e293b] via-[#131d31] to-[#0b1222] border border-[#3b82f6]/40 shadow-2xl p-6 sm:p-8 space-y-6">
        <AnimatedBubbles variant="hero" accent="blue" />

        <div className="relative space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#2563eb]/20 border border-[#38bdf8]/40 text-[#60a5fa] flex items-center justify-center">
            {mode === 'detecting' ? (
              <Loader2 size={22} className="animate-spin" />
            ) : mode === 'detected' ? (
              <MapPin size={22} />
            ) : (
              <Globe2 size={22} />
            )}
          </div>

          <h2 id="country-onboarding-title" className="text-xl sm:text-2xl font-bold text-[#f8fafc] tracking-tight">
            {mode === 'detecting'
              ? 'Vérification de votre localisation...'
              : mode === 'detected'
                ? 'Confirmez votre pays de résidence'
                : 'Sélectionnez votre pays'}
          </h2>

          <p className="text-sm text-[#cbd5e1] leading-relaxed">
            {mode === 'detecting' &&
              'Nous recherchons votre localisation afin de vous rattacher au classement de votre pays.'}
            {mode === 'detected' &&
              'Votre pays a été pré-renseigné pour le classement par pays IT HUB. Vous pouvez le confirmer tel quel ou en choisir un autre.'}
            {mode === 'manual_required' &&
              'La localisation automatique n’a pas abouti. Veuillez choisir votre pays dans la liste ci-dessous pour accéder à votre espace étudiant.'}
          </p>
        </div>

        {mode === 'detecting' ? (
          <div className="relative py-6 flex items-center justify-center gap-3 rounded-2xl bg-[#0b1222]/80 border border-[#334155] text-sm text-[#94a3b8]">
            <Loader2 size={18} className="animate-spin text-[#38bdf8]" />
            <span>Détection en cours...</span>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="relative space-y-5">
            {mode === 'detected' && selectedCountry && (
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm font-medium">
                <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />
                <span>
                  Pays détecté : <strong className="text-white">{formatCountryDisplay(selectedCountry, selectedCode)}</strong>
                </span>
              </div>
            )}

            {mode === 'manual_required' && (
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs sm:text-sm font-medium">
                <AlertTriangle size={18} className="shrink-0 text-amber-400" />
                <span>Sélection obligatoire : la localisation automatique est indisponible.</span>
              </div>
            )}

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="onboarding-country-select" className="block text-xs font-semibold text-[#94a3b8]">
                {mode === 'detected' ? 'Pays sélectionné (modifiable)' : 'Votre pays *'}
              </label>
              <CountrySelect
                id="onboarding-country-select"
                value={selectedCountry}
                countryCode={selectedCode}
                onChange={(name, code) => {
                  setSelectedCountry(name);
                  setSelectedCode(code);
                  setError('');
                }}
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedCountry.trim()}
              className="w-full py-3 px-5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-[#2563eb]/25"
            >
              {submitting ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === 'detected' ? 'Confirmer et continuer' : 'Valider et continuer'}
                  </span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
