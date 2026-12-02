import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminService } from '../../api/services';
import { AdminStats } from '../../api/types';
import {
  Users,
  Award,
  TrendingUp,
  BarChart3,
  Zap,
  UserPlus,
  BookOpen,
  CheckCircle,
  Key,
  Mail,
  Target,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, activityData] = await Promise.all([
          adminService.getStats(),
          adminService.getRecentActivity(1, 5),
        ]);
        setStats(statsData);
        setRecentActivity(Array.isArray(activityData) ? activityData : activityData?.results || []);
      } catch (err: any) {
        setError(err.message || 'Erreur lors de la récupération des données');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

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
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-6 py-4 rounded-xl text-sm font-semibold">
          {error}
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Étudiants inscrits',
      value: stats?.total_users || 0,
      change: `${(stats?.users_growth || 0) >= 0 ? '+' : ''}${stats?.users_growth || 0}%`,
      icon: Users,
      accent: 'bg-[#7c3aed]',
      trend: (stats?.users_growth || 0) >= 0 ? 'up' : 'down',
    },
    {
      label: 'Quiz créés',
      value: stats?.total_quizzes || 0,
      sub: stats?.active_quizzes !== undefined ? `${stats.active_quizzes} actifs` : undefined,
      change: `${(stats?.quizzes_growth || 0) >= 0 ? '+' : ''}${stats?.quizzes_growth || 0}%`,
      icon: BookOpen,
      accent: 'bg-indigo-600',
      trend: (stats?.quizzes_growth || 0) >= 0 ? 'up' : 'down',
    },
    {
      label: 'Tentatives totales',
      value: stats?.total_attempts || 0,
      change: `${(stats?.attempts_growth || 0) >= 0 ? '+' : ''}${stats?.attempts_growth || 0}%`,
      icon: Zap,
      accent: 'bg-purple-600',
      trend: (stats?.attempts_growth || 0) >= 0 ? 'up' : 'down',
    },
    {
      label: 'Certifications',
      value: stats?.total_certifications || 0,
      sub: `Réussite : ${stats?.success_rate ?? 0}%`,
      change: `${(stats?.certifications_growth || 0) >= 0 ? '+' : ''}${stats?.certifications_growth || 0}%`,
      icon: Award,
      accent: 'bg-violet-600',
      trend: (stats?.certifications_growth || 0) >= 0 ? 'up' : 'down',
    },
  ];

  const quizPerformance = stats?.quiz_performance || [];

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#7c3aed]/15 rounded-lg border border-[#7c3aed]/25">
              <BarChart3 className="text-[#a78bfa]" size={20} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase">
              Vue d'ensemble
            </h1>
          </div>
          <p className="text-[#94a3b8] text-sm sm:text-base font-medium mt-1">
            Suivi en temps réel des quiz, tentatives et certifications IT HUB.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/quizzes?create=1')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#7c3aed]/25 transition-all active:scale-95"
        >
          <Plus size={16} />
          <span>Nouveau Quiz</span>
        </button>
      </header>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="bg-[#0a0f1d] border border-[#7c3aed25] p-5 rounded-2xl hover:border-[#7c3aed60] transition-colors relative overflow-hidden"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={cn('p-2.5 rounded-xl shadow-lg', stat.accent)}>
                <stat.icon size={18} className="text-white" />
              </div>
              <span
                className={cn(
                  'px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border tabular-nums',
                  stat.trend === 'up'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-red-500/10 text-red-400 border-red-500/20'
                )}
              >
                {stat.change}
              </span>
            </div>

            <p className="text-[#94a3b8] text-[10px] uppercase font-black tracking-[0.18em] mb-1">
              {stat.label}
            </p>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight tabular-nums">
                {stat.value}
              </h3>
              {stat.sub && (
                <span className="text-xs font-bold text-[#a78bfa] tabular-nums">{stat.sub}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Global Success Rate + Quiz Performance Analytics */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-[#0a0f1d] border border-[#7c3aed20] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-white uppercase tracking-tight flex items-center gap-2">
                <Target size={18} className="text-[#a78bfa]" />
                Performance par Quiz
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                Taux de réussite et certifications délivrées par examen.
              </p>
            </div>
            <Link
              to="/admin/quizzes"
              className="text-xs font-bold text-[#a78bfa] hover:text-white flex items-center gap-1 transition-colors"
            >
              Gérer les quiz
              <ArrowRight size={14} />
            </Link>
          </div>

          {quizPerformance.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#64748b]">
              Aucune donnée de performance disponible pour le moment.
            </div>
          ) : (
            <div className="space-y-4">
              {quizPerformance.map((q) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-[#0f172a]/70 border border-[#7c3aed15] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-bold text-sm text-white truncate">{q.title}</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#7c3aed]/15 text-[#c4b5fd] text-[10px] font-bold uppercase">
                        {q.category}
                      </span>
                      {!q.is_active && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-700/60 text-slate-300 text-[10px] font-bold uppercase">
                          Inactif
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs font-bold tabular-nums">
                      <span className="text-[#94a3b8]">{q.attempts_count} essais</span>
                      <span className="text-[#c4b5fd]">{q.certifications_count} certif.</span>
                      <span className="text-emerald-400">{q.pass_rate}% réussite</span>
                    </div>
                  </div>
                  <div className="h-2 bg-[#0a0f1d] rounded-full overflow-hidden border border-[#7c3aed15]">
                    <div
                      className="h-full bg-gradient-to-r from-[#7c3aed] to-[#a855f7] rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, q.pass_rate))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Global Success Rate & Quick CTA */}
        <div className="space-y-6">
          <div className="bg-[#0a0f1d] border border-[#7c3aed25] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-widest text-[#a78bfa]">
                Taux de réussite global
              </span>
              <TrendingUp size={18} className="text-[#a78bfa]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black text-white tabular-nums">
                {stats?.success_rate ?? 0}%
              </span>
              <span className="text-xs text-[#94a3b8]">des tentatives validées</span>
            </div>
            <div className="h-2.5 bg-[#0f172a] rounded-full overflow-hidden border border-[#7c3aed20]">
              <div
                className="h-full bg-gradient-to-r from-[#7c3aed] to-[#c084fc] rounded-full"
                style={{ width: `${Math.min(100, Math.max(0, stats?.success_rate || 0))}%` }}
              />
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#7c3aed] to-[#4f46e5] rounded-2xl p-6 text-white shadow-2xl space-y-4">
            <BookOpen size={26} className="text-white/80" />
            <div>
              <h2 className="text-xl font-black tracking-tight uppercase leading-tight">
                Créer un nouvel examen
              </h2>
              <p className="text-white/85 text-xs sm:text-sm font-medium mt-1.5 leading-relaxed">
                Configurez un quiz certifiant avec questions, durée limite et seuil de validation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/quizzes?create=1')}
              className="w-full py-3 bg-white text-[#6d28d9] rounded-xl font-black uppercase tracking-widest text-xs shadow-lg hover:bg-violet-50 transition-all active:scale-95"
            >
              Créer un Quiz
            </button>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-[#0a0f1d] border border-[#7c3aed20] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-black text-white tracking-tight uppercase">Activité Récente</h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Derniers événements enregistrés sur la plateforme.
            </p>
          </div>
          <Link
            to="/admin/activity"
            className="text-xs font-black text-[#a78bfa] uppercase tracking-widest hover:text-white px-4 py-2 bg-[#7c3aed15] border border-[#7c3aed25] rounded-xl w-fit transition-colors"
          >
            Voir tout
          </Link>
        </div>

        <div className="space-y-3">
          {recentActivity.length === 0 ? (
            <div className="text-center py-8 text-sm text-[#64748b]">Aucune activité récente</div>
          ) : (
            recentActivity.slice(0, 4).map((activity: any, idx: number) => (
              <div
                key={`${activity.type}-${activity.id}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0f172a]/60 border border-[#7c3aed10] hover:border-[#7c3aed30] transition-all"
              >
                <div className="flex items-center gap-3.5">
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
                    {activity.type === 'certification' && <Award size={16} />}
                    {activity.type === 'quiz_created' && <BookOpen size={16} />}
                    {activity.type === 'user_registered' && <UserPlus size={16} />}
                    {activity.type === 'quiz_attempt' && <CheckCircle size={16} />}
                    {activity.type === 'password_reset' && <Key size={14} />}
                    {activity.type === 'email_verified' && <Mail size={14} />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-white text-sm truncate">
                      {activity.type === 'quiz_created' ? 'Nouveau quiz créé' : activity.user_name}
                    </p>
                    <p className="text-xs text-[#94a3b8] truncate">
                      {activity.type === 'certification' && `Attestation obtenue : ${activity.quiz_title}`}
                      {activity.type === 'quiz_created' && `${activity.quiz_title} (${activity.quiz_category || 'Général'})`}
                      {activity.type === 'user_registered' && `Inscription : ${activity.user_email}`}
                      {activity.type === 'quiz_attempt' &&
                        `Tentative sur ${activity.quiz_title} — ${activity.passed ? 'Réussi' : 'Échoué'}`}
                      {activity.type === 'password_reset' && `Réinitialisation demandée : ${activity.user_email}`}
                      {activity.type === 'email_verified' && `Email vérifié : ${activity.user_email}`}
                    </p>
                  </div>
                </div>
                <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                  <span className="text-[#94a3b8] text-xs font-mono">{activity.time_ago}</span>
                  {(activity.type === 'certification' || activity.type === 'quiz_attempt') && (
                    <span
                      className={cn(
                        'text-xs font-bold tabular-nums',
                        activity.type === 'certification' || activity.passed
                          ? 'text-emerald-400'
                          : 'text-red-400'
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
