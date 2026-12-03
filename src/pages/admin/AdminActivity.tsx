import React, { useEffect, useState } from 'react';
import { adminService } from '../../api/services';
import {
  Award,
  BookOpen,
  UserPlus,
  CheckCircle,
  Activity,
  Calendar,
  Filter,
  Key,
  Mail,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export const AdminActivity: React.FC = () => {
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    page_size: 10,
    total_pages: 1,
  });

  const loadActivities = async (page: number, type: string) => {
    setLoading(true);
    setError('');
    try {
      const activityData = await adminService.getRecentActivity(page, 10, type);
      setRecentActivity(activityData.results || []);
      setPagination({
        total: activityData.total || 0,
        page: activityData.page || 1,
        page_size: activityData.page_size || 10,
        total_pages: Math.max(1, activityData.total_pages || 1),
      });
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la récupération des activités');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities(1, filterType);
  }, [filterType]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement des activités">
        <div className="h-12 w-72 bg-[#161f33] rounded-lg animate-pulse" />
        <div className="h-96 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-20">
        <div role="alert" className="bg-red-500/10 border border-red-500/25 text-red-400 px-6 py-4 rounded-xl text-sm font-medium">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#1e293b]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc]">
            Activité récente
          </h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            Journal complet des événements et certifications de la plateforme.
          </p>
        </div>

        <div className="relative">
          <Filter size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a78bfa] pointer-events-none" />
          <select
            aria-label="Filtrer par type d'activité"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="pl-9 pr-5 py-2 bg-[#0f1524] border border-[#1e293b] rounded-xl text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 cursor-pointer text-xs sm:text-sm"
          >
            <option value="all">Toutes les activités</option>
            <option value="certification">Certifications</option>
            <option value="quiz_created">Quiz créés</option>
            <option value="user_registered">Inscriptions</option>
            <option value="quiz_attempt">Tentatives</option>
            <option value="password_reset">Réinitialisations mot de passe</option>
            <option value="email_verified">Vérifications email</option>
          </select>
        </div>
      </header>

      <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e293b] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-[#a78bfa]" />
            <span className="text-xs font-mono font-medium text-[#94a3b8] tabular-nums">
              {pagination.total} activité{pagination.total > 1 ? 's' : ''} trouvée{pagination.total > 1 ? 's' : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadActivities(pagination.page - 1, filterType)}
              disabled={pagination.page <= 1}
              aria-label="Page précédente"
              className="p-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-[#cbd5e1] hover:border-[#7c3aed]/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-mono font-medium text-[#94a3b8] px-2 tabular-nums">
              Page {pagination.page} / {pagination.total_pages}
            </span>
            <button
              type="button"
              onClick={() => loadActivities(pagination.page + 1, filterType)}
              disabled={pagination.page >= pagination.total_pages}
              aria-label="Page suivante"
              className="p-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-[#cbd5e1] hover:border-[#7c3aed]/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="p-5">
          {recentActivity.length === 0 ? (
            <div className="text-center py-12">
              <Activity size={26} className="text-[#64748b] mx-auto mb-3" />
              <p className="text-[#64748b] text-sm font-medium">Aucune activité trouvée</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#1e293b]">
              {recentActivity.map((activity, idx) => (
                <li
                  key={`${activity.type}-${activity.id}-${idx}`}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0',
                        activity.type === 'certification' && 'bg-[#7c3aed]',
                        activity.type === 'quiz_created' && 'bg-emerald-600',
                        activity.type === 'user_registered' && 'bg-indigo-600',
                        activity.type === 'quiz_attempt' && 'bg-amber-600',
                        activity.type === 'password_reset' && 'bg-rose-600',
                        activity.type === 'email_verified' && 'bg-violet-600',
                      )}
                    >
                      {activity.type === 'certification' && <Award size={15} />}
                      {activity.type === 'quiz_created' && <BookOpen size={15} />}
                      {activity.type === 'user_registered' && <UserPlus size={15} />}
                      {activity.type === 'quiz_attempt' && <CheckCircle size={15} />}
                      {activity.type === 'password_reset' && <Key size={15} />}
                      {activity.type === 'email_verified' && <Mail size={15} />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-[#f8fafc] text-sm truncate">
                        {activity.type === 'quiz_created' ? 'Nouveau quiz créé' : activity.user_name}
                      </p>
                      <p className="text-xs text-[#94a3b8] truncate">
                        {activity.type === 'certification' && `A obtenu le certificat ${activity.quiz_title}`}
                        {activity.type === 'quiz_created' && `${activity.quiz_title} (${activity.quiz_category || 'Général'})`}
                        {activity.type === 'user_registered' && `Nouvel étudiant inscrit : ${activity.user_email}`}
                        {activity.type === 'quiz_attempt' &&
                          `Tentative : ${activity.quiz_title} — ${activity.passed ? 'Réussi' : 'Échoué'}`}
                        {activity.type === 'password_reset' && `Réinitialisation : ${activity.user_email}`}
                        {activity.type === 'email_verified' && `Email vérifié : ${activity.user_email}`}
                      </p>
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                    <span className="text-[#94a3b8] text-xs font-mono tabular-nums">{activity.time_ago}</span>
                    {activity.type === 'certification' && (
                      <span className="text-emerald-400 text-xs font-mono font-semibold tabular-nums">
                        {activity.score}%
                      </span>
                    )}
                    {activity.type === 'quiz_attempt' && (
                      <span
                        className={cn(
                          'text-xs font-mono font-semibold tabular-nums',
                          activity.passed ? 'text-emerald-400' : 'text-red-400',
                        )}
                      >
                        {activity.score}%
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
