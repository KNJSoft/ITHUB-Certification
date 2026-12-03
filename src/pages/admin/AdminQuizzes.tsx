import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminService, quizService } from '../../api/services';
import { AdminQuizResultsResponse, Quiz } from '../../api/types';
import { ConfirmModal } from '../../components/ConfirmModal';
import { downloadCsv, filterQuizAttempts } from '../../utils/adminExport';
import {
  Plus,
  Search,
  Edit2,
  BookOpen,
  Star,
  Trash2,
  Copy,
  BarChart2,
  Download,
  CheckCircle,
  PauseCircle,
  XCircle,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

interface QuizFormState {
  title: string;
  category: string;
  description: string;
  attemptsAllowed: number;
  difficulty: string;
  trainer_name: string;
  timer_minutes: number;
  min_score_percentage: number;
  validity_hours: number;
  is_active: boolean;
  expiration_date: string;
  questions: any[];
}

const DEFAULT_QUIZ_FORM: QuizFormState = {
  title: '',
  category: '',
  description: '',
  attemptsAllowed: 2,
  difficulty: 'medium',
  trainer_name: '',
  timer_minutes: 30,
  min_score_percentage: 80,
  validity_hours: 24,
  is_active: true,
  expiration_date: '',
  questions: [],
};

export const AdminQuizzes: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyQuizId, setBusyQuizId] = useState<string | null>(null);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [newQuiz, setNewQuiz] = useState<QuizFormState>(DEFAULT_QUIZ_FORM);
  const [defaultLimits, setDefaultLimits] = useState({
    attemptsAllowed: 2,
    timer_minutes: 30,
    min_score_percentage: 80,
    validity_hours: 24,
  });

  // Delete confirmation modal
  const [quizToDelete, setQuizToDelete] = useState<Quiz | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Results modal
  const [resultsData, setResultsData] = useState<AdminQuizResultsResponse | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsSearch, setResultsSearch] = useState('');
  const [resultsStatusFilter, setResultsStatusFilter] = useState<'all' | 'passed' | 'failed'>('all');

  const loadQuizzes = async () => {
    const data = await quizService.getAdminQuizzes();
    setQuizzes(Array.isArray(data) ? data : data?.results || []);
  };

  useEffect(() => {
    const init = async () => {
      try {
        const [quizzesRes, settingsRes] = await Promise.allSettled([
          quizService.getAdminQuizzes(),
          adminService.getSettings(),
        ]);

        if (quizzesRes.status === 'fulfilled') {
          const d = quizzesRes.value;
          setQuizzes(Array.isArray(d) ? d : d?.results || []);
        } else {
          setPageError(quizzesRes.reason?.message || 'Erreur lors de la récupération des quiz');
        }

        if (settingsRes.status === 'fulfilled' && settingsRes.value) {
          const s = settingsRes.value;
          setDefaultLimits({
            attemptsAllowed: s.default_max_attempts || 2,
            timer_minutes: s.default_timer_minutes || 30,
            min_score_percentage: s.default_min_score_percentage || 80,
            validity_hours: s.default_validity_hours || 24,
          });
        }
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (searchParams.get('create') === '1' && !loading) {
      openCreateModal();
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, loading]);

  const openCreateModal = () => {
    setEditingQuiz(null);
    setModalError('');
    setNewQuiz({
      ...DEFAULT_QUIZ_FORM,
      attemptsAllowed: defaultLimits.attemptsAllowed,
      timer_minutes: defaultLimits.timer_minutes,
      min_score_percentage: defaultLimits.min_score_percentage,
      validity_hours: defaultLimits.validity_hours,
    });
    setIsModalOpen(true);
  };

  const handleToggleActive = async (quiz: Quiz) => {
    try {
      setBusyQuizId(quiz.id);
      setPageError('');
      setFeedback('');
      const updated = await quizService.toggleQuizActive(quiz.id);
      setQuizzes((prev) => prev.map((q) => (q.id === quiz.id ? { ...q, ...updated } : q)));
      setFeedback(
        updated.is_active
          ? `Le quiz « ${quiz.title} » est maintenant actif.`
          : `Le quiz « ${quiz.title} » a été désactivé.`,
      );
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors du changement de statut');
    } finally {
      setBusyQuizId(null);
    }
  };

  const handleDuplicate = async (quiz: Quiz) => {
    try {
      setBusyQuizId(quiz.id);
      setPageError('');
      setFeedback('');
      const cloned = await quizService.duplicateQuiz(quiz.id);
      setQuizzes((prev) => [cloned, ...prev]);
      setFeedback(`Quiz dupliqué : « ${cloned.title} » (inactif par défaut).`);
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors de la duplication du quiz');
    } finally {
      setBusyQuizId(null);
    }
  };

  const handleOpenResults = async (quiz: Quiz) => {
    setResultsLoading(true);
    setResultsSearch('');
    setResultsStatusFilter('all');
    setPageError('');
    try {
      const data = await quizService.getAdminQuizResults(quiz.id);
      setResultsData(data);
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors de la récupération des résultats');
    } finally {
      setResultsLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!quizToDelete) return;
    setDeleting(true);
    try {
      await quizService.deleteQuiz(quizToDelete.id);
      setQuizzes((prev) => prev.filter((q) => q.id !== quizToDelete.id));
      setFeedback(`Quiz « ${quizToDelete.title} » supprimé.`);
      setQuizToDelete(null);
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors de la suppression du quiz');
    } finally {
      setDeleting(false);
    }
  };

  const validateQuizForm = (): string | null => {
    if (!newQuiz.title.trim() || !newQuiz.trainer_name.trim() || newQuiz.questions.length === 0) {
      return 'Veuillez remplir le titre, le nom du formateur et ajouter au moins une question.';
    }
    for (let i = 0; i < newQuiz.questions.length; i++) {
      const q = newQuiz.questions[i];
      if (!q.text?.trim()) {
        return `La question ${i + 1} doit contenir un énoncé.`;
      }
      const validOpts = (q.options || []).filter((o: any) => o.text?.trim());
      if (validOpts.length < 2) {
        return `La question ${i + 1} doit avoir au moins 2 options remplies.`;
      }
      if (!q.options?.some((o: any) => o.is_correct)) {
        return `Veuillez sélectionner la bonne réponse pour la question ${i + 1}.`;
      }
    }
    return null;
  };

  const handleCreateQuiz = async () => {
    const validationErr = validateQuizForm();
    if (validationErr) {
      setModalError(validationErr);
      return;
    }
    setSubmitting(true);
    setModalError('');
    try {
      const quizData = {
        title: newQuiz.title.trim(),
        description: newQuiz.description.trim(),
        category: newQuiz.category || 'Other',
        difficulty: newQuiz.difficulty,
        trainer_name: newQuiz.trainer_name.trim(),
        timer_minutes: Math.max(1, Number(newQuiz.timer_minutes) || 30),
        min_score_percentage: Math.min(100, Math.max(1, Number(newQuiz.min_score_percentage) || 80)),
        max_attempts: Math.max(1, Number(newQuiz.attemptsAllowed) || 2),
        validity_hours: Math.max(1, Number(newQuiz.validity_hours) || 24),
        questions: newQuiz.questions,
      };
      await quizService.createQuiz(quizData);
      setIsModalOpen(false);
      await loadQuizzes();
      setFeedback(`Quiz « ${quizData.title} » créé avec succès.`);
    } catch (err: any) {
      setModalError(err.message || 'Erreur lors de la création du quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateQuiz = async () => {
    if (!editingQuiz) return;
    const validationErr = validateQuizForm();
    if (validationErr) {
      setModalError(validationErr);
      return;
    }
    setSubmitting(true);
    setModalError('');
    try {
      const quizData: Record<string, any> = {
        title: newQuiz.title.trim(),
        description: newQuiz.description.trim(),
        category: newQuiz.category || 'Other',
        difficulty: newQuiz.difficulty,
        trainer_name: newQuiz.trainer_name.trim(),
        timer_minutes: Math.max(1, Number(newQuiz.timer_minutes) || 30),
        min_score_percentage: Math.min(100, Math.max(1, Number(newQuiz.min_score_percentage) || 80)),
        max_attempts: Math.max(1, Number(newQuiz.attemptsAllowed) || 2),
        validity_hours: Math.max(1, Number(newQuiz.validity_hours) || 24),
        is_active: newQuiz.is_active,
        questions: newQuiz.questions,
      };
      if (newQuiz.expiration_date) {
        quizData.expiration_date = new Date(newQuiz.expiration_date).toISOString();
      }
      await quizService.updateQuiz(editingQuiz.id, quizData);
      setIsModalOpen(false);
      setEditingQuiz(null);
      await loadQuizzes();
      setFeedback(`Quiz « ${quizData.title} » mis à jour.`);
    } catch (err: any) {
      setModalError(err.message || 'Erreur lors de la mise à jour du quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditQuiz = async (quiz: Quiz) => {
    setBusyQuizId(quiz.id);
    setModalError('');
    try {
      const quizDetails = await quizService.getAdminQuizById(quiz.id);
      setEditingQuiz(quizDetails);
      const localExpiration = quizDetails.expiration_date
        ? new Date(quizDetails.expiration_date).toISOString().slice(0, 16)
        : '';
      setNewQuiz({
        title: quizDetails.title,
        category: quizDetails.category,
        description: quizDetails.description,
        attemptsAllowed:
          quizDetails.max_attempts ??
          (quizDetails as any).attemptsAllowed ??
          defaultLimits.attemptsAllowed,
        difficulty: quizDetails.difficulty,
        trainer_name: quizDetails.trainer_name,
        timer_minutes: quizDetails.timer_minutes,
        min_score_percentage: quizDetails.min_score_percentage,
        validity_hours: quizDetails.validity_hours,
        is_active: quizDetails.is_active,
        expiration_date: localExpiration,
        questions: quizDetails.questions || [],
      });
      setIsModalOpen(true);
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors de la récupération des détails du quiz');
    } finally {
      setBusyQuizId(null);
    }
  };

  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((q) => {
      const matchesSearch =
        q.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (q.category || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && q.is_active) ||
        (statusFilter === 'inactive' && !q.is_active);
      return matchesSearch && matchesStatus;
    });
  }, [quizzes, searchTerm, statusFilter]);

  const filteredResults = useMemo(() => {
    if (!resultsData) return [];
    return filterQuizAttempts(resultsData.attempts || [], {
      search: resultsSearch,
      status: resultsStatusFilter,
    });
  }, [resultsData, resultsSearch, resultsStatusFilter]);

  const handleExportQuizResultsCsv = () => {
    if (!resultsData) return;
    downloadCsv(
      `resultats-${resultsData.quiz.title}`,
      ['Étudiant', 'Email', 'Score (%)', 'Statut', 'Certifié', 'Date de tentative'],
      filteredResults.map((a) => [
        a.student_name,
        a.student_email,
        a.score,
        a.passed ? 'Réussi' : 'Échoué',
        a.certified ? 'Oui' : 'Non',
        new Date(a.attempt_date).toLocaleString('fr-FR'),
      ]),
    );
  };

  const inputClass =
    'w-full bg-[#080b14] border border-[#1e293b] px-3.5 py-2.5 rounded-lg text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 focus:border-[#7c3aed]';

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement des quiz">
        <div className="flex items-center justify-between">
          <div className="h-8 w-56 bg-[#161f33] rounded-lg animate-pulse" />
          <div className="h-10 w-36 bg-[#161f33] rounded-xl animate-pulse" />
        </div>
        <div className="h-96 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#1e293b]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc]">
            Gestion des quiz
          </h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            Créez, activez, dupliquez et suivez les résultats de vos examens.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white px-4 py-2.5 rounded-xl font-semibold text-sm transition-colors shadow-md shadow-[#7c3aed]/20 whitespace-nowrap shrink-0"
        >
          <Plus size={16} />
          <span>Nouveau quiz</span>
        </button>
      </header>

      {pageError && (
        <div role="alert" className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {pageError}
        </div>
      )}

      {feedback && (
        <div role="status" className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium">
          {feedback}
        </div>
      )}

      <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#1e293b] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" size={15} />
            <input
              type="search"
              aria-label="Rechercher un quiz"
              placeholder="Rechercher par titre ou catégorie..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 focus:border-[#7c3aed]"
            />
          </div>

          <div className="inline-flex items-center p-1 bg-[#080b14] border border-[#1e293b] rounded-lg self-start sm:self-auto">
            {(['all', 'active', 'inactive'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                  statusFilter === status
                    ? 'bg-[#7c3aed] text-white'
                    : 'text-[#94a3b8] hover:text-[#f8fafc]',
                )}
              >
                {status === 'all' ? 'Tous' : status === 'active' ? 'Actifs' : 'Inactifs'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-xs font-medium text-[#94a3b8] border-b border-[#1e293b]">
                <th className="px-5 py-3.5">Titre & questions</th>
                <th className="px-4 py-3.5 hidden sm:table-cell">Catégorie</th>
                <th className="px-4 py-3.5 text-center hidden md:table-cell">Expiration</th>
                <th className="px-4 py-3.5 text-center hidden sm:table-cell">Essais max</th>
                <th className="px-4 py-3.5 text-center hidden sm:table-cell">Tentatives</th>
                <th className="px-4 py-3.5 text-center">Statut</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e293b]/80 text-sm">
              {filteredQuizzes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-[#64748b]">
                    Aucun quiz ne correspond à votre recherche.
                  </td>
                </tr>
              ) : (
                filteredQuizzes.map((quiz) => (
                  <tr key={quiz.id} className="hover:bg-[#7c3aed]/[0.04] transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-[#7c3aed]/15 rounded-lg flex items-center justify-center text-[#a78bfa] shrink-0">
                          <BookOpen size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#f8fafc] truncate">{quiz.title}</p>
                          <p className="text-xs text-[#94a3b8] font-mono tabular-nums mt-0.5">
                            {quiz.questions_count ?? 0} questions · Seuil {quiz.min_score_percentage}%
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 hidden sm:table-cell text-xs font-medium text-[#c4b5fd]">
                      {quiz.category || 'Général'}
                    </td>
                    <td className="px-4 py-4 text-center hidden md:table-cell text-xs font-mono tabular-nums text-[#cbd5e1]">
                      {quiz.expiration_date
                        ? new Date(quiz.expiration_date).toLocaleDateString('fr-FR')
                        : 'Illimitée'}
                    </td>
                    <td className="px-4 py-4 text-center hidden sm:table-cell font-mono tabular-nums text-xs text-[#f8fafc]">
                      {quiz.max_attempts ?? (quiz as any).attemptsAllowed ?? '—'}
                    </td>
                    <td className="px-4 py-4 text-center hidden sm:table-cell font-mono tabular-nums text-xs text-emerald-400">
                      {quiz.attempts_count || 0}
                    </td>
                    <td className="px-4 py-4 text-center">
                      <button
                        type="button"
                        disabled={busyQuizId === quiz.id}
                        onClick={() => handleToggleActive(quiz)}
                        aria-label={`${quiz.is_active ? 'Désactiver' : 'Activer'} le quiz ${quiz.title}`}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 whitespace-nowrap',
                          quiz.is_active
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/20'
                            : 'bg-[#080b14] text-[#94a3b8] border-[#1e293b] hover:border-[#7c3aed]/50',
                        )}
                      >
                        {quiz.is_active ? <CheckCircle size={12} /> : <PauseCircle size={12} />}
                        <span>{quiz.is_active ? 'Actif' : 'Inactif'}</span>
                      </button>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenResults(quiz)}
                          aria-label={`Voir les résultats de ${quiz.title}`}
                          title="Voir les résultats"
                          className="p-2 bg-[#080b14] hover:bg-[#7c3aed] text-[#a78bfa] hover:text-white rounded-lg border border-[#1e293b] transition-colors"
                        >
                          <BarChart2 size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={busyQuizId === quiz.id}
                          onClick={() => handleDuplicate(quiz)}
                          aria-label={`Dupliquer ${quiz.title}`}
                          title="Dupliquer"
                          className="p-2 bg-[#080b14] hover:bg-[#7c3aed] text-[#94a3b8] hover:text-white rounded-lg border border-[#1e293b] transition-colors disabled:opacity-50"
                        >
                          <Copy size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={busyQuizId === quiz.id}
                          onClick={() => handleEditQuiz(quiz)}
                          aria-label={`Modifier ${quiz.title}`}
                          title="Modifier"
                          className="p-2 bg-[#080b14] hover:bg-[#7c3aed] text-[#94a3b8] hover:text-white rounded-lg border border-[#1e293b] transition-colors disabled:opacity-50"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuizToDelete(quiz)}
                          aria-label={`Supprimer ${quiz.title}`}
                          title="Supprimer"
                          className="p-2 bg-[#080b14] hover:bg-red-600 text-[#94a3b8] hover:text-white rounded-lg border border-[#1e293b] transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2-Panel Quiz Editor Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quiz-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-[#0f1524] border border-[#1e293b] w-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-[#1e293b] flex justify-between items-center gap-4">
              <div>
                <h2 id="quiz-modal-title" className="text-lg font-bold text-[#f8fafc]">
                  {editingQuiz ? 'Modifier le quiz' : 'Créer un nouveau quiz'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  Configurez les paramètres généraux à gauche et rédigez vos questions à droite.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Fermer la fenêtre"
                className="p-2 rounded-lg text-[#94a3b8] hover:text-white hover:bg-[#1e293b] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mx-6 mt-4 bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium">
                {modalError}
              </div>
            )}

            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#1e293b]">
              {/* Left Panel: Quiz Configuration */}
              <div className="lg:col-span-5 p-6 space-y-4">
                <h3 className="text-xs font-semibold text-[#a78bfa]">Paramètres du quiz</h3>

                <div className="space-y-1.5">
                  <label htmlFor="quiz-title" className="text-xs font-medium text-[#cbd5e1]">
                    Titre du quiz
                  </label>
                  <input
                    id="quiz-title"
                    type="text"
                    placeholder="ex: Azure Solutions Architect"
                    className={inputClass}
                    value={newQuiz.title}
                    onChange={(e) => setNewQuiz({ ...newQuiz, title: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="quiz-category" className="text-xs font-medium text-[#cbd5e1]">
                      Catégorie
                    </label>
                    <select
                      id="quiz-category"
                      className={inputClass}
                      value={newQuiz.category}
                      onChange={(e) => setNewQuiz({ ...newQuiz, category: e.target.value })}
                    >
                      <option value="">Sélectionner</option>
                      {newQuiz.category &&
                        ![
                          'Cloud',
                          'DevOps',
                          'Frontend',
                          'Security',
                          'Backend',
                          'Mobile',
                          'Data',
                          'AI',
                          'Blockchain',
                          'IoT',
                          'Cybersecurity',
                          'Database',
                          'Networking',
                          'Other',
                        ].includes(newQuiz.category) && (
                          <option value={newQuiz.category}>{newQuiz.category}</option>
                        )}
                      <option value="Cloud">Cloud</option>
                      <option value="DevOps">DevOps</option>
                      <option value="Frontend">Frontend</option>
                      <option value="Security">Security</option>
                      <option value="Backend">Backend</option>
                      <option value="Mobile">Mobile</option>
                      <option value="Data">Data</option>
                      <option value="AI">AI</option>
                      <option value="Blockchain">Blockchain</option>
                      <option value="IoT">IoT</option>
                      <option value="Cybersecurity">Cybersecurity</option>
                      <option value="Database">Database</option>
                      <option value="Networking">Networking</option>
                      <option value="Other">Autre</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="quiz-difficulty" className="text-xs font-medium text-[#cbd5e1]">
                      Difficulté
                    </label>
                    <select
                      id="quiz-difficulty"
                      className={inputClass}
                      value={newQuiz.difficulty}
                      onChange={(e) => setNewQuiz({ ...newQuiz, difficulty: e.target.value })}
                    >
                      <option value="easy">Facile</option>
                      <option value="medium">Moyen</option>
                      <option value="hard">Difficile</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="quiz-trainer" className="text-xs font-medium text-[#cbd5e1]">
                    Formateur / Animateur Meet
                  </label>
                  <input
                    id="quiz-trainer"
                    type="text"
                    placeholder="Nom du formateur"
                    className={inputClass}
                    value={newQuiz.trainer_name}
                    onChange={(e) => setNewQuiz({ ...newQuiz, trainer_name: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="quiz-desc" className="text-xs font-medium text-[#cbd5e1]">
                    Description
                  </label>
                  <textarea
                    id="quiz-desc"
                    rows={2}
                    placeholder="Décrivez les objectifs de cette certification..."
                    className={cn(inputClass, 'resize-none')}
                    value={newQuiz.description}
                    onChange={(e) => setNewQuiz({ ...newQuiz, description: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="quiz-timer" className="text-xs font-medium text-[#cbd5e1]">
                      Durée (min)
                    </label>
                    <input
                      id="quiz-timer"
                      type="number"
                      min="1"
                      className={cn(inputClass, 'font-mono tabular-nums')}
                      value={newQuiz.timer_minutes}
                      onChange={(e) =>
                        setNewQuiz({
                          ...newQuiz,
                          timer_minutes: Math.max(1, parseInt(e.target.value, 10) || 1),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="quiz-minscore" className="text-xs font-medium text-[#cbd5e1]">
                      Score min (%)
                    </label>
                    <input
                      id="quiz-minscore"
                      type="number"
                      min="1"
                      max="100"
                      className={cn(inputClass, 'font-mono tabular-nums')}
                      value={newQuiz.min_score_percentage}
                      onChange={(e) =>
                        setNewQuiz({
                          ...newQuiz,
                          min_score_percentage: Math.min(100, Math.max(1, parseInt(e.target.value, 10) || 1)),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="quiz-validity" className="text-xs font-medium text-[#cbd5e1]">
                      Validité (h)
                    </label>
                    <input
                      id="quiz-validity"
                      type="number"
                      min="1"
                      className={cn(inputClass, 'font-mono tabular-nums')}
                      value={newQuiz.validity_hours}
                      onChange={(e) =>
                        setNewQuiz({
                          ...newQuiz,
                          validity_hours: Math.max(1, parseInt(e.target.value, 10) || 1),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="quiz-attempts" className="text-xs font-medium text-[#cbd5e1]">
                      Tentatives max
                    </label>
                    <input
                      id="quiz-attempts"
                      type="number"
                      min="1"
                      className={cn(inputClass, 'font-mono tabular-nums')}
                      value={newQuiz.attemptsAllowed}
                      onChange={(e) =>
                        setNewQuiz({
                          ...newQuiz,
                          attemptsAllowed: Math.max(1, parseInt(e.target.value, 10) || 1),
                        })
                      }
                    />
                  </div>
                </div>

                {editingQuiz && (
                  <div className="space-y-3 pt-2 border-t border-[#1e293b]">
                    <div className="space-y-1.5">
                      <label htmlFor="quiz-expiration" className="text-xs font-medium text-[#cbd5e1]">
                        Date d&apos;expiration
                      </label>
                      <input
                        id="quiz-expiration"
                        type="datetime-local"
                        className={inputClass}
                        value={newQuiz.expiration_date}
                        onChange={(e) => setNewQuiz({ ...newQuiz, expiration_date: e.target.value })}
                      />
                    </div>
                    <label className="flex items-center gap-2.5 text-sm text-[#f8fafc] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newQuiz.is_active}
                        onChange={(e) => setNewQuiz({ ...newQuiz, is_active: e.target.checked })}
                        className="w-4 h-4 accent-[#7c3aed]"
                      />
                      <span>Quiz actif pour les étudiants</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Right Panel: Questions Builder */}
              <div className="lg:col-span-7 p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-[#a78bfa]">
                      Questions ({newQuiz.questions.length})
                    </h3>
                    <p className="text-xs text-[#64748b] mt-0.5">
                      Cochez le bouton radio devant la bonne réponse.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewQuiz({
                        ...newQuiz,
                        questions: [
                          ...newQuiz.questions,
                          {
                            text: '',
                            options: [
                              { text: '', is_correct: true },
                              { text: '', is_correct: false },
                              { text: '', is_correct: false },
                              { text: '', is_correct: false },
                            ],
                          },
                        ],
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus size={14} />
                    <span>Ajouter une question</span>
                  </button>
                </div>

                {newQuiz.questions.length === 0 ? (
                  <div className="py-16 text-center border border-dashed border-[#1e293b] rounded-xl space-y-2">
                    <p className="text-sm font-medium text-[#cbd5e1]">Aucune question ajoutée</p>
                    <p className="text-xs text-[#64748b]">
                      Cliquez sur « Ajouter une question » pour commencer à rédiger ce quiz.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {newQuiz.questions.map((question, qIndex) => (
                      <div key={qIndex} className="bg-[#080b14] border border-[#1e293b] rounded-xl p-4 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-semibold text-[#a78bfa] font-mono">
                            Question {qIndex + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setNewQuiz({
                                ...newQuiz,
                                questions: newQuiz.questions.filter((_, i) => i !== qIndex),
                              });
                            }}
                            className="text-red-400 hover:text-red-300 text-xs font-medium"
                          >
                            Supprimer
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Écrivez votre question ici..."
                          className={cn(inputClass, 'bg-[#0f1524] resize-none')}
                          value={question.text}
                          onChange={(e) => {
                            const updated = [...newQuiz.questions];
                            updated[qIndex] = { ...updated[qIndex], text: e.target.value };
                            setNewQuiz({ ...newQuiz, questions: updated });
                          }}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {question.options.map((option: any, oIndex: number) => (
                            <div key={oIndex} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct-${qIndex}`}
                                aria-label={`Bonne réponse question ${qIndex + 1} option ${oIndex + 1}`}
                                checked={option.is_correct}
                                onChange={() => {
                                  const updated = [...newQuiz.questions];
                                  updated[qIndex] = {
                                    ...updated[qIndex],
                                    options: updated[qIndex].options.map((opt: any, i: number) => ({
                                      ...opt,
                                      is_correct: i === oIndex,
                                    })),
                                  };
                                  setNewQuiz({ ...newQuiz, questions: updated });
                                }}
                                className="w-4 h-4 accent-[#7c3aed] shrink-0"
                              />
                              <input
                                type="text"
                                placeholder={`Option ${oIndex + 1}`}
                                className="flex-1 bg-[#0f1524] border border-[#1e293b] px-3 py-2 rounded-lg text-[#f8fafc] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                                value={option.text}
                                onChange={(e) => {
                                  const updated = [...newQuiz.questions];
                                  const nextOptions = [...updated[qIndex].options];
                                  nextOptions[oIndex] = { ...nextOptions[oIndex], text: e.target.value };
                                  updated[qIndex] = { ...updated[qIndex], options: nextOptions };
                                  setNewQuiz({ ...newQuiz, questions: updated });
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#1e293b] flex items-center justify-end gap-3 bg-[#0d1220]">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2.5 bg-[#080b14] border border-[#1e293b] text-[#cbd5e1] rounded-xl font-semibold text-sm hover:border-[#7c3aed]/50 transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={editingQuiz ? handleUpdateQuiz : handleCreateQuiz}
                disabled={submitting}
                className="px-5 py-2.5 bg-[#7c3aed] text-white rounded-xl font-semibold text-sm hover:bg-[#6d28d9] transition-colors disabled:opacity-50"
              >
                {submitting
                  ? editingQuiz
                    ? 'Mise à jour...'
                    : 'Création...'
                  : editingQuiz
                  ? 'Enregistrer les modifications'
                  : 'Publier le quiz'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Modal Résultats d'un Quiz */}
      {(resultsData || resultsLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quiz-results-title"
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <div className="bg-[#0f1524] border border-[#1e293b] w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#1e293b] flex items-center justify-between gap-4">
              <div>
                <h2 id="quiz-results-title" className="text-lg font-bold text-[#f8fafc]">
                  {resultsLoading ? 'Chargement des résultats...' : `Résultats — ${resultsData?.quiz.title}`}
                </h2>
                {resultsData && (
                  <p className="text-xs text-[#94a3b8] mt-1 font-mono tabular-nums">
                    {resultsData.quiz.total_attempts} tentatives · {resultsData.quiz.pass_rate}% réussite ·{' '}
                    {resultsData.quiz.certifications_count} certifications délivrées
                    {resultsData.quiz.average_rating != null && (
                      <> · ★ {resultsData.quiz.average_rating}/5 ({resultsData.quiz.reviews_count ?? 0} avis)</>
                    )}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {resultsData && (
                  <button
                    type="button"
                    onClick={handleExportQuizResultsCsv}
                    className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Download size={14} />
                    <span>Exporter CSV</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setResultsData(null)}
                  aria-label="Fermer les résultats"
                  className="p-2 rounded-lg text-[#94a3b8] hover:text-white hover:bg-[#1e293b] transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {resultsLoading ? (
              <div className="p-12 flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-[#7c3aed] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              resultsData && (
                <div className="p-6 space-y-5 overflow-y-auto flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-sm">
                      <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" />
                      <input
                        type="search"
                        aria-label="Filtrer les résultats par étudiant"
                        placeholder="Rechercher un étudiant..."
                        value={resultsSearch}
                        onChange={(e) => setResultsSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
                      />
                    </div>

                    <div className="inline-flex items-center p-1 bg-[#080b14] border border-[#1e293b] rounded-lg">
                      {(['all', 'passed', 'failed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setResultsStatusFilter(st)}
                          className={cn(
                            'px-3 py-1 rounded-md text-xs font-semibold transition-colors',
                            resultsStatusFilter === st
                              ? 'bg-[#7c3aed] text-white'
                              : 'text-[#94a3b8] hover:text-white',
                          )}
                        >
                          {st === 'all' ? 'Tous' : st === 'passed' ? 'Réussis' : 'Échoués'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredResults.length === 0 ? (
                    <div className="py-10 text-center text-sm text-[#64748b]">
                      Aucune tentative enregistrée pour ce filtre.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="text-xs font-medium text-[#94a3b8] border-b border-[#1e293b]">
                            <th className="pb-3 pr-4">Étudiant</th>
                            <th className="pb-3 pr-4 hidden sm:table-cell">Email</th>
                            <th className="pb-3 pr-4">Score</th>
                            <th className="pb-3 pr-4">Résultat</th>
                            <th className="pb-3 pr-4">Certifié</th>
                            <th className="pb-3">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1e293b]">
                          {filteredResults.map((a) => (
                            <tr key={a.id} className="hover:bg-[#7c3aed]/[0.04]">
                              <td className="py-3 pr-4 font-semibold text-white">{a.student_name}</td>
                              <td className="py-3 pr-4 text-[#94a3b8] hidden sm:table-cell">
                                {a.student_email}
                              </td>
                              <td className="py-3 pr-4 font-mono font-semibold text-white tabular-nums">
                                {a.score}%
                              </td>
                              <td className="py-3 pr-4">
                                {a.passed ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                                    <CheckCircle size={13} /> Réussi
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-red-400 font-semibold">
                                    <XCircle size={13} /> Échoué
                                  </span>
                                )}
                              </td>
                              <td className="py-3 pr-4 text-xs">
                                {a.certified ? (
                                  <span className="text-[#c4b5fd] font-semibold">Oui</span>
                                ) : (
                                  <span className="text-[#64748b]">Non</span>
                                )}
                              </td>
                              <td className="py-3 text-[#94a3b8] font-mono tabular-nums text-xs">
                                {new Date(a.attempt_date).toLocaleString('fr-FR')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Student Feedback & Ratings for this quiz */}
                  <div className="pt-5 border-t border-[#1e293b] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-[#a78bfa]">
                        Avis et notes des étudiants ({resultsData.feedbacks?.length || 0})
                      </h3>
                      {resultsData.quiz.average_rating != null && (
                        <span className="inline-flex items-center gap-1 text-amber-300 text-xs font-mono font-semibold">
                          <Star size={12} className="fill-amber-400 text-amber-400" />
                          {resultsData.quiz.average_rating}/5
                        </span>
                      )}
                    </div>

                    {!resultsData.feedbacks || resultsData.feedbacks.length === 0 ? (
                      <p className="text-xs text-[#64748b]">Aucun avis soumis sur ce quiz pour le moment.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {resultsData.feedbacks.map((fb) => (
                          <div
                            key={fb.id}
                            className="p-3.5 rounded-xl bg-[#080b14] border border-[#1e293b] space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white">{fb.user_name}</span>
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    size={11}
                                    className={cn(
                                      s <= fb.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-600',
                                    )}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="text-xs text-[#cbd5e1]">
                              {fb.comment || 'Note sans commentaire.'}
                            </p>
                            <p className="text-[11px] text-[#64748b] font-mono tabular-nums">
                              {new Date(fb.updated_at).toLocaleDateString('fr-FR')}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(quizToDelete)}
        title="Supprimer ce quiz ?"
        message={`Voulez-vous vraiment supprimer « ${quizToDelete?.title || ''} » ? Toutes ses questions et tentatives associées seront supprimées.`}
        confirmLabel="Supprimer"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setQuizToDelete(null)}
      />
    </div>
  );
};
