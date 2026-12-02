import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, Calendar, CheckCircle2, Code2, ShieldAlert, User, BookOpen, ArrowRight } from 'lucide-react';
import { studentService } from '../../api/services';
import { CertificateVerification } from '../../api/types';

export const VerifyCertificate: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<CertificateVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!id) {
        setError('Identifiant d’attestation manquant.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const result = await studentService.verifyCertification(id);
        if (!active) return;
        setData(result);
      } catch (err: any) {
        if (!active) return;
        setError(err.message || 'Attestation introuvable ou invalide');
      } finally {
        if (active) setLoading(false);
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [id]);

  const formattedDate = data?.obtained_date
    ? new Date(data.obtained_date).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <div className="min-h-screen bg-[#0f172a] text-[#f8fafc] flex flex-col">
      <header className="h-16 border-b border-[#1e293b] bg-[#0b1222]/90 px-4 sm:px-8 flex items-center justify-between">
        <Link
          to="/app/login"
          className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] rounded-lg"
        >
          <div className="w-8 h-8 bg-[#2563eb] rounded-lg flex items-center justify-center shrink-0">
            <Code2 size={17} className="text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight text-[#f8fafc]">IT HUB</span>
        </Link>

        <Link
          to="/app/login"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#94a3b8] hover:text-[#f8fafc] transition-colors"
        >
          <span>Portail étudiant</span>
          <ArrowRight size={14} />
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        {loading ? (
          <div className="w-full max-w-xl bg-[#1e293b]/70 border border-[#334155] rounded-2xl p-8 space-y-5" aria-busy="true">
            <div className="h-12 w-12 bg-[#334155]/60 rounded-2xl mx-auto animate-pulse" />
            <div className="h-6 w-64 bg-[#334155]/60 rounded-lg mx-auto animate-pulse" />
            <div className="h-32 bg-[#0f172a]/70 rounded-xl animate-pulse" />
          </div>
        ) : error || !data?.valid ? (
          <div className="w-full max-w-md bg-[#1e293b]/80 border border-[#334155] rounded-2xl p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 mx-auto flex items-center justify-center">
              <ShieldAlert size={28} />
            </div>
            <h1 className="text-xl font-bold text-[#f8fafc]">Attestation non reconnue</h1>
            <p className="text-sm text-[#94a3b8] leading-relaxed">
              {error || 'Aucune attestation officielle ne correspond à cet identifiant.'}
            </p>
            <div className="pt-2">
              <Link
                to="/app/login"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <span>Accéder à IT HUB</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        ) : (
          <section
            aria-label="Vérification officielle de certification"
            className="w-full max-w-2xl bg-[#1e293b]/80 border border-[#334155] rounded-2xl overflow-hidden"
          >
            <div className="p-6 sm:p-8 border-b border-[#334155] bg-gradient-to-br from-[#0b1222] via-[#132043] to-[#1e293b]">
              <div className="flex items-center gap-3 text-emerald-400 text-xs sm:text-sm font-semibold">
                <CheckCircle2 size={18} className="shrink-0" />
                <span>Attestation officielle vérifiée par IT HUB</span>
              </div>

              <div className="mt-5 flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#2563eb]/20 border border-[#2563eb]/40 text-[#60a5fa] flex items-center justify-center shrink-0">
                  <Award size={24} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[#94a3b8]">Titulaire de la certification</p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#f8fafc] tracking-tight mt-0.5">
                    {data.student_name}
                  </h1>
                  <p className="text-sm sm:text-base text-[#18c7b8] font-semibold mt-1.5">
                    {data.quiz_title}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#0f172a] border border-[#334155]/80 rounded-xl p-4">
                  <dt className="text-xs text-[#64748b] flex items-center gap-1.5">
                    <BookOpen size={13} />
                    <span>Domaine</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#f8fafc] mt-1">{data.category}</dd>
                </div>

                <div className="bg-[#0f172a] border border-[#334155]/80 rounded-xl p-4">
                  <dt className="text-xs text-[#64748b] flex items-center gap-1.5">
                    <User size={13} />
                    <span>Formateur référent</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#f8fafc] mt-1">{data.trainer_name}</dd>
                </div>

                <div className="bg-[#0f172a] border border-[#334155]/80 rounded-xl p-4">
                  <dt className="text-xs text-[#64748b] flex items-center gap-1.5">
                    <Calendar size={13} />
                    <span>Date de délivrance</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#f8fafc] mt-1">{formattedDate}</dd>
                </div>

                <div className="bg-[#0f172a] border border-[#334155]/80 rounded-xl p-4">
                  <dt className="text-xs text-[#64748b]">Identifiant du certificat</dt>
                  <dd className="text-sm font-mono tabular-nums font-bold text-[#18c7b8] mt-1">
                    {data.certificate_code}
                    {typeof data.score === 'number' && (
                      <span className="text-xs font-sans font-medium text-[#94a3b8] ml-2">
                        · Score {data.score}%
                      </span>
                    )}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-[#64748b] leading-relaxed">
                Cette page atteste l&apos;authenticité du certificat enregistré dans le registre officiel IT HUB.
              </p>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
