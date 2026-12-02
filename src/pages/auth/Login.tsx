import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../api/services';
import { Lock, Mail, Loader2, Code2, ArrowRight, AlertCircle } from 'lucide-react';
import { useRateLimit } from '../../hooks/useRateLimit';

interface LoginProps {
  isAdmin?: boolean;
}

export const Login: React.FC<LoginProps> = ({ isAdmin = false }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const rateLimit = useRateLimit('login');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response: any = await authService.login(email, password);

      if (!response.email_verified && response.redirect_to) {
        setError(response.message || 'Email non vérifié. Un nouveau code de vérification a été envoyé.');
        setTimeout(() => {
          navigate(`${response.redirect_to}?email=${encodeURIComponent(email)}`);
        }, 2000);
        return;
      }

      if (response.user?.is_active === false) {
        setError('Désolé, votre compte a été désactivé. Contactez un administrateur.');
        return;
      }

      login(response.user as any, response.token);
      rateLimit.recordAttempt(true);

      const userRole = response.user.role;
      if (userRole === 'admin') {
        navigate('/admin/dashboard');
      } else if (userRole === 'student') {
        navigate('/app/dashboard');
      } else {
        setError('Rôle utilisateur non reconnu');
      }
    } catch (err: any) {
      rateLimit.recordAttempt(false);

      if (err.message?.includes('Trop de requêtes')) {
        setError('Trop de tentatives. Veuillez attendre quelques instants.');
      } else {
        setError(err.message || 'Identifiants invalides');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-4 bg-[#2563eb] text-white">
            <Code2 size={24} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#f8fafc] tracking-tight">
            {isAdmin ? 'Espace Administration' : 'Connexion IT HUB'}
          </h1>
          <p className="text-[#94a3b8] mt-1.5 text-sm">
            Accédez à vos évaluations et attestations de certification.
          </p>
        </div>

        <div className="bg-[#1e293b]/80 p-6 sm:p-8 rounded-2xl border border-[#334155]">
          <form onSubmit={handleSubmit} className="space-y-5">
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
              <label htmlFor="login-email" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Adresse e-mail
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                  <Mail size={16} />
                </div>
                <input
                  id="login-email"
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
                <label htmlFor="login-password" className="block text-xs font-medium text-[#94a3b8]">
                  Mot de passe
                </label>
                <Link
                  to="/app/forgot-password"
                  className="text-xs text-[#60a5fa] hover:text-[#93c5fd] hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </div>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                  <Lock size={16} />
                </div>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-sm"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || rateLimit.isBlocked}
              className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm whitespace-nowrap"
            >
              {loading ? (
                <Loader2 className="animate-spin" size={17} />
              ) : (
                <>
                  <span>Se connecter</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          {!isAdmin && (
            <div className="mt-6 pt-5 border-t border-[#334155]/70 text-center text-[#94a3b8] text-sm">
              Pas encore de compte ?{' '}
              <Link to="/app/register" className="text-[#60a5fa] font-semibold hover:underline">
                Créer un compte
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
