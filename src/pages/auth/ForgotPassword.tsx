import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authService } from '../../api/services';
import { Mail, Loader2, ArrowRight, ArrowLeft, CheckCircle2 } from 'lucide-react';

export const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await authService.forgotPassword(email);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'envoi de l'e-mail");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-[#1e293b]/80 p-8 rounded-2xl border border-[#334155] text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
            <CheckCircle2 size={28} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-[#f8fafc] tracking-tight">E-mail envoyé</h1>
            <p className="text-sm text-[#94a3b8] leading-relaxed">
              Un code de réinitialisation a été envoyé à <span className="text-[#f8fafc] font-medium">{email}</span>. Vérifiez votre boîte de réception.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/app/reset-password?email=${encodeURIComponent(email)}`)}
            className="w-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm whitespace-nowrap"
          >
            <span>Entrer le code</span>
            <ArrowRight size={15} />
          </button>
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
            Mot de passe oublié ?
          </h1>
          <p className="text-[#94a3b8] mt-1.5 text-sm">
            Entrez votre adresse e-mail pour recevoir un code de réinitialisation.
          </p>
        </div>

        <div className="bg-[#1e293b]/80 p-6 sm:p-8 rounded-2xl border border-[#334155]">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="forgot-email" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Adresse e-mail
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748b] group-focus-within:text-[#2563eb] transition-colors">
                  <Mail size={16} />
                </div>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb] transition-colors placeholder-[#64748b] text-sm"
                  placeholder="nom@exemple.com"
                  required
                />
              </div>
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
                  <span>Envoyer le code</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#334155]/70 text-center text-sm">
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
