import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { studentService } from '../../api/services';
import { Certification } from '../../api/types';
import { normalizeApiList } from '../../utils/studentStats';
import { Award, Download, Calendar, Search, ArrowRight } from 'lucide-react';

export const Certifications: React.FC = () => {
  const [certs, setCerts] = useState<Certification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const fetchCerts = async () => {
      try {
        const data = await studentService.getCertifications();
        if (!active) return;
        setCerts(normalizeApiList<Certification>(data));
      } catch (err: any) {
        if (!active) return;
        setError(err.message || 'Erreur lors de la récupération des attestations');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchCerts();
    return () => {
      active = false;
    };
  }, []);

  const filteredCerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return certs;
    return certs.filter((cert) => cert.quiz_title.toLowerCase().includes(q));
  }, [certs, searchQuery]);

  const handleDownload = async (cert: Certification, format: 'pdf' | 'png') => {
    const key = `${cert.id}:${format}`;
    setDownloadingKey(key);
    setDownloadError('');
    try {
      const blob =
        format === 'pdf'
          ? await studentService.downloadCertificationPDF(cert.id)
          : await studentService.downloadCertificationPNG(cert.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certification-${cert.id}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      setDownloadError(err.message || `Erreur lors du téléchargement du fichier ${format.toUpperCase()}`);
    } finally {
      setDownloadingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-8" aria-busy="true" aria-label="Chargement des certifications">
        <div className="space-y-2">
          <div className="h-8 w-56 bg-[#1e293b] rounded-lg animate-pulse" />
          <div className="h-4 w-80 max-w-full bg-[#1e293b]/70 rounded-lg animate-pulse" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[0, 1].map((idx) => (
            <div key={idx} className="h-52 bg-[#1e293b]/60 border border-[#334155]/50 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-20">
        <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-400 px-6 py-4 rounded-xl text-sm font-medium max-w-md text-center">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#1e293b]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc] text-balance">
            Mes certifications
          </h1>
          <p className="text-sm sm:text-base text-[#94a3b8] mt-1">
            Retrouvez et téléchargez vos attestations officielles délivrées par IT HUB.
          </p>
        </div>

        {certs.length > 0 && (
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" />
              <label htmlFor="cert-search" className="sr-only">Rechercher une certification</label>
              <input
                id="cert-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher..."
                className="w-48 sm:w-56 pl-9 pr-3.5 py-2 bg-[#0b1222] border border-[#334155] rounded-xl text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb]"
              />
            </div>
            <span className="text-xs font-mono tabular-nums text-[#94a3b8] whitespace-nowrap shrink-0">
              {certs.length} {certs.length > 1 ? 'titres' : 'titre'}
            </span>
          </div>
        )}
      </header>

      {downloadError && (
        <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {downloadError}
        </div>
      )}

      {certs.length === 0 ? (
        <div className="bg-[#1e293b]/40 border border-[#334155]/70 rounded-2xl py-16 px-6 text-center">
          <div className="w-14 h-14 bg-[#1e293b] border border-[#334155] rounded-2xl flex items-center justify-center mx-auto mb-5 text-[#2563eb]">
            <Award size={28} />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-[#f8fafc]">
            Aucune certification obtenue pour le moment
          </h2>
          <p className="text-sm text-[#94a3b8] mt-1.5 max-w-md mx-auto">
            Validez une évaluation depuis votre tableau de bord pour générer automatiquement votre attestation PDF et PNG.
          </p>
          <button
            type="button"
            onClick={() => navigate('/app/dashboard')}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
          >
            <span>Parcourir les évaluations</span>
            <ArrowRight size={15} />
          </button>
        </div>
      ) : filteredCerts.length === 0 ? (
        <div className="bg-[#1e293b]/40 border border-[#334155]/70 rounded-2xl py-14 px-6 text-center">
          <p className="text-base font-semibold text-[#f8fafc]">Aucune certification trouvée</p>
          <p className="text-sm text-[#94a3b8] mt-1">Essayez un autre mot-clé.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredCerts.map((cert) => {
            const pdfLoading = downloadingKey === `${cert.id}:pdf`;
            const pngLoading = downloadingKey === `${cert.id}:png`;
            const formattedDate = new Date(cert.obtained_date).toLocaleDateString('fr-FR', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });

            return (
              <article
                key={cert.id}
                className="bg-[#1e293b]/70 border border-[#334155]/80 hover:border-[#2563eb]/60 rounded-2xl p-6 flex flex-col justify-between gap-6 transition-colors duration-150"
              >
                <div className="flex items-start gap-4 sm:gap-5">
                  {/* Visual Certificate Emblem echoing the IT HUB certificate palette */}
                  <div
                    aria-hidden="true"
                    className="w-16 h-20 rounded-xl bg-gradient-to-br from-[#0b1222] via-[#1e40af] to-[#2563eb] border border-[#3b82f6]/30 flex flex-col items-center justify-center shrink-0 relative overflow-hidden"
                  >
                    <Award size={26} className="text-[#f8fafc]" />
                    <span className="mt-1.5 w-8 h-0.5 bg-[#18c7b8] rounded-full" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
                      <span className="font-medium text-[#60a5fa]">IT HUB</span>
                      <span aria-hidden="true">·</span>
                      <span>Attestation officielle</span>
                    </div>

                    <h2 className="text-lg font-bold text-[#f8fafc] leading-snug line-clamp-2">
                      {cert.quiz_title}
                    </h2>

                    <p className="inline-flex items-center gap-1.5 text-xs text-[#94a3b8] font-mono tabular-nums pt-0.5">
                      <Calendar size={13} className="text-[#64748b]" />
                      <span>Délivrée le {formattedDate}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-[#334155]/60">
                  <button
                    type="button"
                    onClick={() => handleDownload(cert, 'pdf')}
                    disabled={Boolean(downloadingKey)}
                    aria-label={`Télécharger le certificat PDF pour ${cert.quiz_title}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
                  >
                    <Download size={14} />
                    <span>{pdfLoading ? 'Téléchargement...' : 'Télécharger PDF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownload(cert, 'png')}
                    disabled={Boolean(downloadingKey)}
                    aria-label={`Télécharger l'image PNG pour ${cert.quiz_title}`}
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0b1222] hover:bg-[#1e293b] border border-[#334155] text-[#f8fafc] text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
                  >
                    <Download size={14} className="text-[#94a3b8]" />
                    <span>{pngLoading ? 'En cours...' : 'PNG'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
