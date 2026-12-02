import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { authService } from '../../api/services';
import { Lock, Loader2, CheckCircle2, ArrowRight, ArrowLeft, AlertCircle } from 'lucide-react';
import { useRateLimit } from '../../hooks/useRateLimit';

export const ResetPassword: React.FC = () => {
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';

  const navigate = useNavigate();
  const rateLimit = useRateLimit('reset_password');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (newPassword !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      setLoading(false);
      return;
    }

    try {
      await authService.resetPassword(email, code, newPassword);
      rateLimit.recordAttempt(true);
      setSuccess(true);
      setTimeout(() => {
        navigate('/app/login');
      }, 2000);
    } catch (err: any) {
      rateLimit.recordAttempt(false);

      if (err.message?.includes('Trop de requêtes')) {
        setError('Trop de tentatives. Veuillez attendre quelques instants.');
      } else {
        setError(err.message || 'Erreur lors de la réinitialisation');
      }
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-[#1e293b]/80 p-8 rounded-2xl border border-[#334155] text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
            <CheckCircle2 size={28} />
          </div>
          <h1 className="text-2xl font-bold text-[#f8fafc] tracking-tight">Mot de passe réinitialisé</h1>
          <p className="text-sm text-[#94a3b8]">
            Votre mot de passe a été modifié avec succès. Redirection en cours...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-[#2563eb] text-white mx-auto flex items-center justify-center mb-4">
            <Lock size={22} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#f8fafc] tracking-tight">
            Réinitialiser le mot de passe
          </h1>
          <p className="text-[#94a3b8] mt-1.5 text-sm">
            Entrez le code de vérification reçu et votre nouveau mot de passe.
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

            <div>
              <label htmlFor="reset-code" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Code de vérification
              </label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="block w-full px-4 py-3 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-center text-xl tracking-[0.35em]"
                placeholder="000000"
                maxLength={6}
                required
              />
            </div>

            <div>
              <label htmlFor="reset-new-password" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Nouveau mot de passe
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                  <Lock size={16} />
                </div>
                <input
                  id="reset-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-sm"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="reset-confirm-password" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Confirmer le mot de passe
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                  <Lock size={16} />
                </div>
                <input
                  id="reset-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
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
                  <span>Réinitialiser le mot de passe</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-[#64748b] text-xs">
            Le code expire après 15 minutes.
          </p>

          <div className="mt-5 pt-5 border-t border-[#334155]/70 text-center text-sm">
            <Link
              to="/app/login"
              className="inline-flex items-center gap-2 text-[#60a5fa] font-semibold hover:underline"
            >
              <ArrowLeft size={14} />
              <span>Retour à la connexion</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
