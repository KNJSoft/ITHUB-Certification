import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../api/services';
import { UserAvatar } from '../UserAvatar';
import { CountryOnboardingModal } from '../CountryOnboardingModal';
import { LayoutDashboard, Award, User, LogOut, Code2, Menu, X, Trophy, Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';
import { AnimatePresence, motion } from 'motion/react';

const PAGE_LABELS: Array<{ match: string; title: string }> = [
  { match: '/app/community', title: 'Communauté & Classement' },
  { match: '/app/certifications', title: 'Certifications' },
  { match: '/app/profile', title: 'Profil' },
  { match: '/app/quiz', title: 'Évaluation' },
  { match: '/app/attempts', title: 'Correction détaillée' },
  { match: '/app/dashboard', title: 'Tableau de bord' },
  { match: '/app/quizzes', title: 'Évaluations' },
];

export const StudentLayout: React.FC = () => {
  const { user, logout, updateUser } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    let active = true;
    authService
      .getCurrentUser()
      .then((freshUser) => {
        if (active && freshUser) {
          updateUser(freshUser);
        }
      })
      .catch(() => {
        // Keep cached session state if background refresh fails
      });
    return () => {
      active = false;
    };
  }, [updateUser]);

  const handleLogout = () => {
    logout();
    navigate('/app/login');
  };

  const navItems = [
    { name: 'Tableau de bord', path: '/app/dashboard', icon: LayoutDashboard },
    { name: 'Communauté & Votes', path: '/app/community', icon: Trophy },
    { name: 'Certifications', path: '/app/certifications', icon: Award },
    { name: 'Profil', path: '/app/profile', icon: User },
  ];

  const firstName = user?.first_name?.trim().split(' ')[0] || 'Étudiant';
  const fullName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || firstName : firstName;
  const initials = `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.toUpperCase() || 'IT';
  const currentSection = PAGE_LABELS.find((item) => location.pathname.startsWith(item.match))?.title || 'Portail étudiant';

  return (
    <div className="min-h-screen bg-[#0f172a] text-[#f8fafc] flex">
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        aria-label="Navigation étudiant"
        className={cn(
          'w-64 border-r border-[#1e293b] flex flex-col fixed inset-y-0 left-0 bg-[#0b1222] z-50 transition-transform duration-200 lg:translate-x-0',
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="h-16 sm:h-18 px-6 flex items-center justify-between border-b border-[#1e293b]">
          <NavLink
            to="/app/dashboard"
            onClick={() => setIsSidebarOpen(false)}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] rounded-lg"
          >
            <div className="w-8 h-8 bg-[#2563eb] rounded-lg flex items-center justify-center shrink-0">
              <Code2 size={17} className="text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight text-[#f8fafc] whitespace-nowrap">IT HUB</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Fermer le menu"
            className="lg:hidden p-2 text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#1e293b] rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setIsSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]',
                  isActive
                    ? 'bg-[#2563eb] text-white'
                    : 'text-[#94a3b8] hover:bg-[#1e293b]/70 hover:text-[#f8fafc]',
                )
              }
            >
              <item.icon size={17} className="shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[#1e293b] space-y-2">
          <div className="px-3.5 py-2.5 rounded-xl bg-[#0f172a] border border-[#1e293b] flex items-center justify-between text-xs">
            <span className="text-[#94a3b8] flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#60a5fa]" />
              <span>Mes points</span>
            </span>
            <span className="font-mono font-bold text-[#60a5fa] tabular-nums">
              {user?.points ?? 0} pts
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#94a3b8] hover:text-red-400 hover:bg-red-500/10 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <LogOut size={17} className="shrink-0" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 min-h-screen flex flex-col lg:ml-64">
        <header className="h-16 border-b border-[#1e293b] sticky top-0 bg-[#0f172a]/90 backdrop-blur-md z-30 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden p-2 -ml-1 text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#1e293b] rounded-lg transition-colors shrink-0"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#64748b] hidden sm:inline whitespace-nowrap">Portail étudiant</span>
              <span className="text-[#334155] hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[#f8fafc] truncate">{currentSection}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <NavLink
              to="/app/community"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2563eb]/15 border border-[#2563eb]/30 text-xs font-bold text-[#93c5fd] hover:bg-[#2563eb]/25 transition-colors tabular-nums"
            >
              <Trophy size={13} className="text-[#60a5fa]" />
              <span>{user?.points ?? 0} pts</span>
            </NavLink>

            <button
              type="button"
              onClick={() => navigate('/app/profile')}
              aria-label={`Ouvrir le profil de ${firstName}`}
              className="flex items-center gap-3 py-1.5 px-2 -mr-2 rounded-xl hover:bg-[#1e293b]/70 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
            >
              <div className="text-right hidden sm:block">
                <p className="text-xs font-semibold text-[#f8fafc] leading-tight">
                  {fullName}
                </p>
                <p className="text-[11px] text-[#94a3b8] leading-tight truncate max-w-[180px]">
                  {user?.email || 'Compte étudiant'}
                </p>
              </div>
              <UserAvatar
                profileImageUrl={user?.profile_image_url}
                profileImage={user?.profile_image}
                name={fullName}
                initials={initials}
                className="w-9 h-9 rounded-xl object-cover border border-[#334155] shrink-0"
                fallbackClassName="w-9 h-9 rounded-xl bg-[#2563eb] flex items-center justify-center font-bold text-white text-xs shrink-0"
              />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 md:p-8">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      <CountryOnboardingModal />
    </div>
  );
};
