import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authService } from '../../api/services';
import { CountrySelect } from '../../components/CountrySelect';
import { detectUserCountry } from '../../utils/geolocation';
import { User, Mail, Lock, Loader2, Code2, ArrowRight, AlertCircle } from 'lucide-react';
import { useRateLimit } from '../../hooks/useRateLimit';

export const Register: React.FC = () => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [userTouchedCountry, setUserTouchedCountry] = useState(false);
  const [autoDetectedCountry, setAutoDetectedCountry] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const rateLimit = useRateLimit('register');

  useEffect(() => {
    let active = true;
    detectUserCountry().then((detected) => {
      if (!active || !detected || userTouchedCountry) return;
      setCountry((prev) => prev || detected.name);
      setCountryCode((prev) => prev || detected.code);
      setAutoDetectedCountry(true);
    });
    return () => {
      active = false;
    };
  }, [userTouchedCountry]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== passwordConfirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    try {
      await authService.register({
        email,
        first_name: firstName,
        last_name: lastName,
        country: country || undefined,
        country_code: countryCode || undefined,
        password,
        password_confirm: passwordConfirm,
      });

      rateLimit.recordAttempt(true);
      navigate(`/app/verify-email?email=${encodeURIComponent(email)}`);
    } catch (err: any) {
      rateLimit.recordAttempt(false);

      if (err.message?.includes('Trop de requêtes')) {
        setError('Trop de tentatives. Veuillez attendre quelques instants.');
      } else {
        setError(err.message || "Erreur lors de l'inscription");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-[#2563eb] text-white mx-auto flex items-center justify-center mb-4">
            <Code2 size={24} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#f8fafc] tracking-tight">
            Créer un compte
          </h1>
          <p className="text-[#94a3b8] mt-1.5 text-sm">
            Rejoignez IT HUB et validez vos compétences.
          </p>
        </div>

        <div className="bg-[#1e293b]/80 p-6 sm:p-8 rounded-2xl border border-[#334155]">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium">
                {error}
              </div>
            )}

            {rateLimit.isBlocked && (
              <div role="alert" className="bg-amber-500/10 border border-amber-500/30 text-amber-400 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>Trop de tentatives. Réessayez dans {rateLimit.getTimeRemaining()} secondes.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="register-first-name" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                  Prénom
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                    <User size={16} />
                  </div>
                  <input
                    id="register-first-name"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="block w-full pl-10 pr-3.5 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-sm"
                    placeholder="Jean"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="register-last-name" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                  Nom
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                    <User size={16} />
                  </div>
                  <input
                    id="register-last-name"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="block w-full pl-10 pr-3.5 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-sm"
                    placeholder="Dupont"
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="register-email" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Adresse e-mail
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                  <Mail size={16} />
                </div>
                <input
                  id="register-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-sm"
                  placeholder="nom@exemple.com"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="register-country" className="block text-xs font-medium text-[#94a3b8]">
                  Pays
                </label>
                {autoDetectedCountry && (
                  <span className="text-[11px] text-[#60a5fa]">Détecté automatiquement</span>
                )}
              </div>
              <CountrySelect
                id="register-country"
                value={country}
                countryCode={countryCode}
                placeholder="Sélectionner votre pays (optionnel)"
                onChange={(name, code) => {
                  setUserTouchedCountry(true);
                  setAutoDetectedCountry(false);
                  setCountry(name);
                  setCountryCode(code);
                }}
              />
            </div>

            <div>
              <label htmlFor="register-password" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Mot de passe
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                  <Lock size={16} />
                </div>
                <input
                  id="register-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-sm"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="register-password-confirm" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Confirmer le mot de passe
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                  <Lock size={16} />
                </div>
                <input
                  id="register-password-confirm"
                  type="password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-sm"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || rateLimit.isBlocked}
              className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm whitespace-nowrap mt-2"
            >
              {loading ? (
                <Loader2 className="animate-spin" size={17} />
              ) : (
                <>
                  <span>Créer mon compte</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#334155]/70 text-center text-[#94a3b8] text-sm">
            Déjà un compte ?{' '}
            <Link to="/app/login" className="text-[#60a5fa] font-semibold hover:underline">
              Se connecter
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
