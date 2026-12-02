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
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-12 h-12 border-4 border-[#7c3aed] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-6 py-4 rounded-xl text-sm font-medium">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#7c3aed]/15 rounded-lg border border-[#7c3aed]/25">
              <Activity className="text-[#a78bfa]" size={20} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase">
              Activité Récente
            </h1>
          </div>
          <p className="text-[#94a3b8] text-sm sm:text-base font-medium mt-1">
            Journal complet des événements et certifications de la plateforme.
          </p>
        </div>

        <div className="relative">
          <Filter size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a78bfa]" />
          <select
            aria-label="Filtrer par type d'activité"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="pl-10 pr-6 py-2.5 bg-[#0a0f1d] border border-[#7c3aed30] rounded-xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 cursor-pointer text-xs sm:text-sm"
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

      <div className="bg-[#0a0f1d] border border-[#7c3aed20] rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-4 sm:p-6 border-b border-[#7c3aed15] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Calendar size={15} className="text-[#a78bfa]" />
            <span className="text-xs font-black text-[#94a3b8] uppercase tracking-wider tabular-nums">
              {pagination.total} activité{pagination.total > 1 ? 's' : ''} trouvée{pagination.total > 1 ? 's' : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadActivities(pagination.page - 1, filterType)}
              disabled={pagination.page <= 1}
              aria-label="Page précédente"
              className="p-2 bg-[#0f172a] border border-[#7c3aed20] rounded-lg text-[#cbd5e1] hover:border-[#7c3aed] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-bold text-[#94a3b8] px-2 tabular-nums">
              Page {pagination.page} / {pagination.total_pages}
            </span>
            <button
              type="button"
              onClick={() => loadActivities(pagination.page + 1, filterType)}
              disabled={pagination.page >= pagination.total_pages}
              aria-label="Page suivante"
              className="p-2 bg-[#0f172a] border border-[#7c3aed20] rounded-lg text-[#cbd5e1] hover:border-[#7c3aed] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-3">
          {recentActivity.length === 0 ? (
            <div className="text-center py-12">
              <Activity size={28} className="text-[#64748b] mx-auto mb-3" />
              <p className="text-[#64748b] text-sm font-medium">Aucune activité trouvée</p>
            </div>
          ) : (
            recentActivity.map((activity, idx) => (
              <div
                key={`${activity.type}-${activity.id}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0f172a]/60 border border-[#7c3aed10] hover:border-[#7c3aed30] transition-all"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0',
                      activity.type === 'certification' && 'bg-gradient-to-br from-[#7c3aed] to-[#4f46e5]',
                      activity.type === 'quiz_created' && 'bg-emerald-600',
                      activity.type === 'user_registered' && 'bg-indigo-600',
                      activity.type === 'quiz_attempt' && 'bg-amber-600',
                      activity.type === 'password_reset' && 'bg-rose-600',
                      activity.type === 'email_verified' && 'bg-violet-600'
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
                    <p className="font-bold text-white text-sm truncate">
                      {activity.type === 'quiz_created' ? 'Nouveau quiz créé' : activity.user_name}
                    </p>
                    <p className="text-xs text-[#94a3b8] truncate">
                      {activity.type === 'certification' && `A obtenu le badge ${activity.quiz_title}`}
                      {activity.type === 'quiz_created' && `${activity.quiz_title} (${activity.quiz_category || 'Général'})`}
                      {activity.type === 'user_registered' && `Nouvel étudiant inscrit : ${activity.user_email}`}
                      {activity.type === 'quiz_attempt' &&
                        `Tentative : ${activity.quiz_title} — ${activity.passed ? 'Réussi' : 'Échoué'}`}
                      {activity.type === 'password_reset' && `Réinitialisation : ${activity.user_email}`}
                      {activity.type === 'email_verified' && `Email vérifié : ${activity.user_email}`}
                    </p>
                  </div>
                </div>
                <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                  <span className="text-[#94a3b8] text-xs font-mono">{activity.time_ago}</span>
                  {activity.type === 'certification' && (
                    <span className="text-emerald-400 text-xs font-bold tabular-nums">
                      Score : {activity.score}%
                    </span>
                  )}
                  {activity.type === 'quiz_attempt' && (
                    <span
                      className={cn(
                        'text-xs font-bold tabular-nums',
                        activity.passed ? 'text-emerald-400' : 'text-red-400'
                      )}
                    >
                      Score : {activity.score}%
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
