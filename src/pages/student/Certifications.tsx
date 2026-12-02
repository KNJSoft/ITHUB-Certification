import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { studentService } from '../../api/services';
import { Certification } from '../../api/types';
import { normalizeApiList } from '../../utils/studentStats';
import { buildCertificateVerifyUrl } from '../../utils/quizSession';
import {
  Award,
  Download,
  Calendar,
  Search,
  ArrowRight,
  Eye,
  Link2,
  Check,
  X,
  ExternalLink,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { AnimatedBubbles } from '../../components/AnimatedBubbles';

export const Certifications: React.FC = () => {
  const [certs, setCerts] = useState<Certification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [previewCert, setPreviewCert] = useState<Certification | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  const previewUrlRef = useRef<string | null>(null);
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

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        window.URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!previewCert) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePreview();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewCert]);

  const filteredCerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return certs;
    return certs.filter((cert) => cert.quiz_title.toLowerCase().includes(q));
  }, [certs, searchQuery]);

  const closePreview = () => {
    if (previewUrlRef.current) {
      window.URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setPreviewError('');
    setPreviewCert(null);
  };

  const handleOpenPreview = async (cert: Certification) => {
    if (previewUrlRef.current) {
      window.URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewCert(cert);
    setPreviewUrl(null);
    setPreviewError('');
    setPreviewLoading(true);
    try {
      const blob = await studentService.downloadCertificationPNG(cert.id);
      const url = window.URL.createObjectURL(blob);
      previewUrlRef.current = url;
      setPreviewUrl(url);
    } catch (err: any) {
      setPreviewError(err.message || "Impossible de charger l'aperçu du certificat.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCopyVerifyLink = async (certId: string) => {
    const url = buildCertificateVerifyUrl(window.location.origin, certId);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'absolute';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(certId);
    window.setTimeout(() => {
      setCopiedId((current) => (current === certId ? null : current));
    }, 2500);
  };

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
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1d4ed8]/30 via-[#172554]/60 to-[#0b1222] border border-[#3b82f6]/35 p-6 sm:p-8 shadow-xl shadow-[#020617]/35">
        <AnimatedBubbles variant="hero" accent="blue" />
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#93c5fd]">
              <Sparkles size={14} className="text-[#38bdf8]" />
              <span>Attestations vérifiables</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#f8fafc] text-balance">
              Mes certifications
            </h1>
            <p className="text-sm sm:text-base text-[#cbd5e1]">
              Retrouvez, prévisualisez et partagez vos attestations officielles délivrées par IT HUB.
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
                  className="w-48 sm:w-56 pl-9 pr-3.5 py-2 bg-[#0b1222]/90 border border-[#334155] rounded-xl text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb]"
                />
              </div>
              <span className="text-xs font-mono tabular-nums text-[#93c5fd] whitespace-nowrap shrink-0">
                {certs.length} {certs.length > 1 ? 'titres' : 'titre'}
              </span>
            </div>
          )}
        </div>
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
            const isCopied = copiedId === cert.id;
            const formattedDate = new Date(cert.obtained_date).toLocaleDateString('fr-FR', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });

            return (
              <article
                key={cert.id}
                className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/85 hover:border-[#3b82f6]/65 rounded-2xl p-6 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 shadow-lg shadow-[#020617]/30"
              >
                <AnimatedBubbles variant="card" accent="blue" />
                <div className="relative flex items-start gap-4 sm:gap-5">
                  <div
                    aria-hidden="true"
                    className="w-16 h-20 rounded-xl bg-gradient-to-br from-[#0b1222] via-[#1e40af] to-[#2563eb] border border-[#3b82f6]/35 flex flex-col items-center justify-center shrink-0 relative overflow-hidden shadow-md"
                  >
                    <Award size={26} className="text-[#f8fafc]" />
                    <span className="mt-1.5 w-8 h-0.5 bg-[#38bdf8] rounded-full" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
                      <span className="font-semibold text-[#60a5fa]">IT HUB</span>
                      <span aria-hidden="true">·</span>
                      <span>Attestation officielle</span>
                    </div>

                    <h2 className="text-lg font-bold text-[#f8fafc] leading-snug line-clamp-2">
                      {cert.quiz_title}
                    </h2>

                    <p className="inline-flex items-center gap-1.5 text-xs text-[#94a3b8] font-mono tabular-nums pt-0.5">
                      <Calendar size={13} className="text-[#60a5fa]" />
                      <span>Délivrée le {formattedDate}</span>
                    </p>
                  </div>
                </div>

                <div className="relative space-y-2.5 pt-4 border-t border-[#334155]/60">
                  <div className="flex items-center gap-2.5">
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
                      className="inline-flex items-center justify-center gap-2 py-2.5 px-3.5 bg-[#0b1222] hover:bg-[#1e293b] border border-[#334155] text-[#f8fafc] text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
                    >
                      <Download size={14} className="text-[#94a3b8]" />
                      <span>{pngLoading ? 'En cours...' : 'PNG'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(cert)}
                      aria-label={`Aperçu du certificat pour ${cert.quiz_title}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#0b1222]/70 hover:bg-[#0b1222] border border-[#334155]/80 text-[#cbd5e1] hover:text-[#f8fafc] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
                    >
                      <Eye size={14} className="text-[#60a5fa]" />
                      <span>Aperçu</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyVerifyLink(cert.id)}
                      aria-label={`Copier le lien de vérification pour ${cert.quiz_title}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#0b1222]/70 hover:bg-[#0b1222] border border-[#334155]/80 text-[#cbd5e1] hover:text-[#f8fafc] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap"
                    >
                      {isCopied ? (
                        <>
                          <Check size={14} className="text-emerald-400" />
                          <span className="text-emerald-400">Lien copié</span>
                        </>
                      ) : (
                        <>
                          <Link2 size={14} className="text-[#94a3b8]" />
                          <span>Copier le lien</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Certificate Preview Modal */}
      {previewCert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm"
          onClick={closePreview}
        >
          <div
            className="w-full max-w-4xl bg-[#0f172a] border border-[#334155] rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[#94a3b8]">Aperçu officiel</p>
                <h2 id="cert-preview-title" className="text-base sm:text-lg font-bold text-[#f8fafc] truncate">
                  {previewCert.quiz_title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closePreview}
                aria-label="Fermer l'aperçu"
                className="p-2 rounded-xl text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#1e293b] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-6 bg-[#0b1222] flex items-center justify-center min-h-[260px] max-h-[70vh] overflow-auto">
              {previewLoading ? (
                <div className="flex flex-col items-center gap-3 text-[#94a3b8] text-sm">
                  <Loader2 size={24} className="animate-spin text-[#2563eb]" />
                  <span>Chargement de l&apos;attestation...</span>
                </div>
              ) : previewError ? (
                <div role="alert" className="text-sm text-red-400 text-center max-w-md">
                  {previewError}
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`Certificat ${previewCert.quiz_title}`}
                  className="max-w-full max-h-[60vh] rounded-xl border border-[#334155] object-contain"
                />
              ) : null}
            </div>

            <div className="px-5 py-4 border-t border-[#1e293b] flex flex-wrap items-center justify-between gap-3">
              <Link
                to={`/verify/${previewCert.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60a5fa] hover:underline"
              >
                <ExternalLink size={13} />
                <span>Ouvrir la page de vérification</span>
              </Link>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => handleDownload(previewCert, 'png')}
                  disabled={Boolean(downloadingKey)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1e293b] hover:bg-[#334155] border border-[#334155] text-xs font-semibold text-[#f8fafc] transition-colors"
                >
                  <Download size={14} />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(previewCert, 'pdf')}
                  disabled={Boolean(downloadingKey)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-xs font-semibold text-white transition-colors"
                >
                  <Download size={14} />
                  <span>Télécharger PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
