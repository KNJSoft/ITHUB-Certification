import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../../api/services';
import { Mail, Loader2, CheckCircle2, ArrowRight, RefreshCw, ArrowLeft } from 'lucide-react';

export const VerifyEmail: React.FC = () => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [success, setSuccess] = useState(false);
  const [resending, setResending] = useState(false);

  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';

  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');

    try {
      const response = await authService.verifyEmail(email, code);

      if (response.access) {
        localStorage.setItem('access_token', response.access);
        localStorage.setItem('refresh_token', response.refresh);
        localStorage.setItem('user', JSON.stringify(response.user));

        setSuccess(true);
        setTimeout(() => {
          navigate('/app/login');
        }, 2000);
      }
    } catch (err: any) {
      setError(err.message || 'Code de vérification incorrect');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError('');
    setInfo('');

    try {
      await authService.register({
        email,
        first_name: '',
        last_name: '',
        password: '',
        password_confirm: '',
      });
      setInfo('Un nouveau code de vérification a été envoyé par e-mail.');
    } catch (err: any) {
      setError(err.message || 'Erreur lors du renvoi du code');
    } finally {
      setResending(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-[#1e293b]/80 p-8 rounded-2xl border border-[#334155] text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
            <CheckCircle2 size={28} />
          </div>
          <h1 className="text-2xl font-bold text-[#f8fafc] tracking-tight">E-mail vérifié</h1>
          <p className="text-sm text-[#94a3b8]">
            Votre compte a été activé avec succès. Redirection vers la connexion en cours...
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
            <Mail size={22} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#f8fafc] tracking-tight">
            Vérifier votre e-mail
          </h1>
          <p className="text-[#94a3b8] mt-1.5 text-sm">
            Entrez le code à 6 chiffres envoyé à {email || 'votre adresse e-mail'}.
          </p>
        </div>

        <div className="bg-[#1e293b]/80 p-6 sm:p-8 rounded-2xl border border-[#334155]">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium">
                {error}
              </div>
            )}

            {info && (
              <div role="status" className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium">
                {info}
              </div>
            )}

            <div>
              <label htmlFor="verify-code" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Code de vérification
              </label>
              <input
                id="verify-code"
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

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm whitespace-nowrap"
            >
              {loading ? (
                <Loader2 className="animate-spin" size={17} />
              ) : (
                <>
                  <span>Vérifier mon compte</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="w-full bg-[#0b1222] hover:bg-[#334155]/60 border border-[#334155] text-[#cbd5e1] font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm whitespace-nowrap"
            >
              {resending ? (
                <Loader2 className="animate-spin" size={15} />
              ) : (
                <>
                  <RefreshCw size={15} />
                  <span>Renvoyer le code</span>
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
