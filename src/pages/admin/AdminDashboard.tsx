import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminService, quizService } from '../../api/services';
import { AdminStats, Quiz, ThemePollItem } from '../../api/types';
import {
  Users,
  Award,
  TrendingUp,
  Zap,
  UserPlus,
  BookOpen,
  CheckCircle,
  Key,
  Mail,
  Target,
  Plus,
  ArrowRight,
  Star,
  Globe2,
  Vote,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  TrendAreaChart,
  DonutProgressChart,
  HorizontalBarChart,
} from '../../components/charts/StatsCharts';
import { buildAdminAlerts } from '../../utils/adminDashboardAlerts';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [polls, setPolls] = useState<ThemePollItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      try {
        const [statsData, activityData, quizzesData, pollsData] = await Promise.all([
          adminService.getStats(),
          adminService.getRecentActivity(1, 5),
          quizService.getAdminQuizzes().catch(() => []),
          adminService.getThemePolls().catch(() => []),
        ]);
        if (!active) return;
        setStats(statsData);
        setRecentActivity(Array.isArray(activityData) ? activityData : activityData?.results || []);
        setQuizzes(Array.isArray(quizzesData) ? quizzesData : quizzesData?.results || []);
        setPolls(Array.isArray(pollsData) ? pollsData : []);
      } catch (err: any) {
        if (!active) return;
        setError(err.message || 'Erreur lors de la récupération des données');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    return () => {
      active = false;
    };
  }, []);

  const alerts = useMemo(
    () => buildAdminAlerts(stats, quizzes, polls),
    [stats, quizzes, polls],
  );

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement du cockpit administrateur">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-8 w-52 bg-[#161f33] rounded-lg animate-pulse" />
            <div className="h-4 w-80 bg-[#161f33]/70 rounded-lg animate-pulse" />
          </div>
          <div className="h-10 w-36 bg-[#161f33] rounded-xl animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-28 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 h-80 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
          <div className="h-80 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
        </div>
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

  const statCards = [
    {
      label: 'Étudiants inscrits',
      value: stats?.total_users || 0,
      change: `${(stats?.users_growth || 0) >= 0 ? '+' : ''}${stats?.users_growth || 0}%`,
      icon: Users,
      trend: (stats?.users_growth || 0) >= 0 ? 'up' : 'down',
    },
    {
      label: 'Quiz créés',
      value: stats?.total_quizzes || 0,
      sub: stats?.active_quizzes !== undefined ? `${stats.active_quizzes} actifs` : undefined,
      change: `${(stats?.quizzes_growth || 0) >= 0 ? '+' : ''}${stats?.quizzes_growth || 0}%`,
      icon: BookOpen,
      trend: (stats?.quizzes_growth || 0) >= 0 ? 'up' : 'down',
    },
    {
      label: 'Tentatives totales',
      value: stats?.total_attempts || 0,
      change: `${(stats?.attempts_growth || 0) >= 0 ? '+' : ''}${stats?.attempts_growth || 0}%`,
      icon: Zap,
      trend: (stats?.attempts_growth || 0) >= 0 ? 'up' : 'down',
    },
    {
      label: 'Certifications',
      value: stats?.total_certifications || 0,
      sub: `${stats?.success_rate ?? 0}% réussite`,
      change: `${(stats?.certifications_growth || 0) >= 0 ? '+' : ''}${stats?.certifications_growth || 0}%`,
      icon: Award,
      trend: (stats?.certifications_growth || 0) >= 0 ? 'up' : 'down',
    },
  ];

  const quizPerformance = stats?.quiz_performance || [];
  const dailyTrendItems = (stats?.daily_activity || []).map((d) => ({
    label: d.label,
    primary: d.attempts,
    secondary: d.certifications,
  }));
  const countryChartItems = (stats?.top_countries || []).slice(0, 6).map((c) => ({
    id: c.country,
    label: c.country,
    value: c.total_points,
    valueLabel: `${c.total_points} pts`,
    helper: `${c.members_count} membre${c.members_count > 1 ? 's' : ''}`,
    color: '#7c3aed',
  }));
  const ratingDistItems = ['5', '4', '3', '2', '1'].map((star) => {
    const count = stats?.feedback_summary?.distribution?.[star] ?? 0;
    return {
      id: star,
      label: `${star} étoile${star !== '1' ? 's' : ''}`,
      value: count,
      valueLabel: `${count}`,
      color: Number(star) >= 4 ? '#10b981' : Number(star) === 3 ? '#f59e0b' : '#ef4444',
    };
  });

  return (
    <div className="space-y-7">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#1e293b]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc] text-balance">
            Vue d&apos;ensemble
          </h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            Suivi en temps réel des évaluations, certifications et vie de la communauté IT HUB.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/quizzes?create=1')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-semibold text-sm transition-colors whitespace-nowrap shrink-0 shadow-md shadow-[#7c3aed]/20"
        >
          <Plus size={16} />
          <span>Nouveau quiz</span>
        </button>
      </header>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="bg-[#0f1524] border border-[#1e293b] hover:border-[#7c3aed]/40 p-5 rounded-xl transition-colors"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#94a3b8]">{stat.label}</span>
              <stat.icon size={16} className="text-[#a78bfa] shrink-0" />
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <p className="text-2xl sm:text-3xl font-bold text-[#f8fafc] font-mono tabular-nums tracking-tight">
                {stat.value}
              </p>
              <span
                className={cn(
                  'text-xs font-mono font-semibold tabular-nums',
                  stat.trend === 'up' ? 'text-emerald-400' : 'text-red-400',
                )}
              >
                {stat.change}
              </span>
            </div>

            {stat.sub && (
              <p className="text-xs text-[#a78bfa] mt-1.5 font-mono tabular-nums">{stat.sub}</p>
            )}
          </div>
        ))}
      </div>

      {/* Main Analytics + Actionable Cockpit */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#f8fafc] flex items-center gap-2">
                <TrendingUp size={17} className="text-[#a78bfa]" />
                <span>Activité des 14 derniers jours</span>
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                Évolution quotidienne des tentatives et attestations délivrées.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-[#cbd5e1] whitespace-nowrap">
              <Link to="/admin/badges" className="hover:text-[#a78bfa] transition-colors font-mono tabular-nums">
                {stats?.badges_summary?.active_badges ?? 0} badges actifs
              </Link>
              <span aria-hidden="true" className="text-[#334155]">·</span>
              <Link
                to="/admin/community"
                className="inline-flex items-center gap-1 hover:text-[#a78bfa] transition-colors font-mono tabular-nums"
              >
                <Vote size={13} className="text-[#a78bfa]" />
                <span>
                  {stats?.active_polls_count ?? 0} vote{(stats?.active_polls_count ?? 0) > 1 ? 's' : ''}
                </span>
              </Link>
            </div>
          </div>

          <TrendAreaChart
            items={dailyTrendItems}
            primaryLabel="Tentatives"
            secondaryLabel="Certifications"
            accentColor="#7c3aed"
            secondaryColor="#10b981"
          />
        </div>

        <div className="space-y-6">
          {/* Global Success Rate */}
          <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#f8fafc]">Taux de réussite global</h2>
              <span className="text-xs font-mono text-[#a78bfa] tabular-nums">
                {stats?.total_certifications ?? 0} certif.
              </span>
            </div>
            <DonutProgressChart
              percentage={stats?.success_rate ?? 0}
              label={`${stats?.total_certifications ?? 0} attestations`}
              sublabel="Ratio global de réussite sur l'ensemble des tentatives."
              accentColor="#7c3aed"
              size={108}
            />
          </div>

          {/* Actionable Cockpit Alerts */}
          <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#f8fafc]">À surveiller</h2>
              <span className="text-xs text-[#64748b] font-mono tabular-nums">
                {alerts.length} point{alerts.length > 1 ? 's' : ''}
              </span>
            </div>

            <ul className="divide-y divide-[#1e293b]">
              {alerts.map((alert) => (
                <li key={alert.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {alert.severity === 'warning' ? (
                      <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 size={15} className="text-[#a78bfa] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#f8fafc]">{alert.title}</p>
                      <p className="text-xs text-[#94a3b8] truncate mt-0.5">{alert.detail}</p>
                    </div>
                  </div>
                  <Link
                    to={alert.to}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#a78bfa] hover:text-[#c4b5fd] whitespace-nowrap shrink-0"
                  >
                    <span>{alert.actionLabel}</span>
                    <ArrowUpRight size={13} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Countries + Ratings + Quiz Performance */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#f8fafc] flex items-center gap-2">
                <Globe2 size={16} className="text-[#a78bfa]" />
                <span>Top pays (points)</span>
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">Cumul des points par pays.</p>
            </div>
            <Link to="/admin/community" className="text-xs font-semibold text-[#a78bfa] hover:text-white">
              Classement
            </Link>
          </div>
          <HorizontalBarChart
            items={countryChartItems}
            accentColor="#7c3aed"
            emptyMessage="Aucun pays renseigné pour le moment."
          />
        </div>

        <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#f8fafc] flex items-center gap-2">
                <Star size={16} className="text-amber-400" />
                <span>Satisfaction étudiants</span>
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5 font-mono tabular-nums">
                Moyenne : {stats?.feedback_summary?.average_rating ?? 0}/5 ({stats?.feedback_summary?.total_reviews ?? 0} avis)
              </p>
            </div>
            <Link to="/admin/community" className="text-xs font-semibold text-[#a78bfa] hover:text-white">
              Voir les avis
            </Link>
          </div>
          <HorizontalBarChart
            items={ratingDistItems}
            accentColor="#7c3aed"
            emptyMessage="Aucun avis reçu pour le moment."
          />
        </div>

        <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#f8fafc] flex items-center gap-2">
                <Target size={16} className="text-[#a78bfa]" />
                <span>Performance par quiz</span>
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">Taux de réussite par examen.</p>
            </div>
            <Link
              to="/admin/quizzes"
              className="text-xs font-semibold text-[#a78bfa] hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <span>Gérer</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {quizPerformance.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748b]">
              Aucune donnée de performance disponible pour le moment.
            </div>
          ) : (
            <div className="divide-y divide-[#1e293b]">
              {quizPerformance.slice(0, 5).map((q) => (
                <div key={q.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-xs text-[#f8fafc] truncate">{q.title}</span>
                    <span className="text-xs font-mono font-semibold text-emerald-400 tabular-nums shrink-0">
                      {q.pass_rate}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#080b14] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#7c3aed] to-[#a855f7] rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, q.pass_rate))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#94a3b8] font-mono tabular-nums">
                    <span>{q.attempts_count} essais · {q.certifications_count} certif.</span>
                    {q.average_rating != null && (
                      <span className="text-amber-300">★ {q.average_rating}/5</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-[#0f1524] border border-[#1e293b] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#f8fafc]">Activité récente</h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Derniers événements enregistrés sur la plateforme.
            </p>
          </div>
          <Link
            to="/admin/activity"
            className="text-xs font-semibold text-[#a78bfa] hover:text-white inline-flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Tout voir</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {recentActivity.length === 0 ? (
          <div className="text-center py-8 text-sm text-[#64748b]">Aucune activité récente</div>
        ) : (
          <ul className="divide-y divide-[#1e293b]">
            {recentActivity.slice(0, 5).map((activity: any, idx: number) => (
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
                    {activity.type === 'password_reset' && <Key size={14} />}
                    {activity.type === 'email_verified' && <Mail size={14} />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-[#f8fafc] text-sm truncate">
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
                <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                  <span className="text-[#94a3b8] text-xs font-mono tabular-nums">{activity.time_ago}</span>
                  {(activity.type === 'certification' || activity.type === 'quiz_attempt') && (
                    <span
                      className={cn(
                        'text-xs font-mono font-semibold tabular-nums',
                        activity.type === 'certification' || activity.passed
                          ? 'text-emerald-400'
                          : 'text-red-400',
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
  );
};
