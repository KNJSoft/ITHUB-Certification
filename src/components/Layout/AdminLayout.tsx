import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../api/services';
import { UserAvatar } from '../UserAvatar';
import {
  LayoutDashboard,
  FileText,
  Users,
  Settings,
  LogOut,
  ShieldCheck,
  User,
  Activity,
  Shield,
  Award,
  Vote,
  Menu,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export const AdminLayout: React.FC = () => {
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
        // Keep cached user state on background refresh errors
      });
    return () => {
      active = false;
    };
  }, [updateUser]);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Gérer les Quiz', path: '/admin/quizzes', icon: FileText },
    { name: 'Badges & Points', path: '/admin/badges', icon: Award },
    { name: 'Communauté & Votes', path: '/admin/community', icon: Vote },
    { name: 'Utilisateurs', path: '/admin/users', icon: Users },
    { name: 'Activité Récente', path: '/admin/activity', icon: Activity },
    { name: 'Sécurité', path: '/admin/security', icon: Shield },
    { name: 'Mon Profil', path: '/admin/profile', icon: User },
    { name: 'Paramètres', path: '/admin/settings', icon: Settings },
  ];

  const currentSection =
    navItems.find((item) => location.pathname.startsWith(item.path))?.name || 'Administration';
  const fullName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email : 'Administrateur';
  const initials =
    `${user?.first_name?.charAt(0) || ''}${user?.last_name?.charAt(0) || ''}`.toUpperCase() || 'AD';

  return (
    <div className="min-h-screen bg-[#0f172a] text-[#f8fafc] flex">
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Admin Sidebar - Violet Theme */}
      <aside
        className={cn(
          'w-64 border-r border-[#7c3aed30] flex flex-col fixed h-full bg-[#0a0f1d] z-50 transition-transform duration-300 lg:translate-x-0',
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="p-6 flex items-center gap-3 justify-between lg:justify-start border-b border-[#7c3aed15]">
          <div className="flex items-center gap-3">
            <div className="bg-[#7c3aed] p-2.5 rounded-xl shadow-lg shadow-[#7c3aed]/30">
              <ShieldCheck size={22} className="text-white" />
            </div>
            <div>
              <span className="font-black text-xl tracking-tighter block leading-none text-white">IT HUB</span>
              <span className="text-[10px] uppercase tracking-[0.25em] text-[#a78bfa] font-black">
                Administration
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Fermer le menu"
            className="lg:hidden p-2 text-[#a78bfa] hover:bg-[#7c3aed15] rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <nav aria-label="Navigation administrateur" className="flex-1 px-4 space-y-1.5 mt-4 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setIsSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group',
                  isActive
                    ? 'bg-[#7c3aed] text-white shadow-lg shadow-[#7c3aed]/25'
                    : 'text-[#94a3b8] hover:bg-[#7c3aed15] hover:text-[#e9d5ff]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    size={17}
                    className={cn(isActive ? 'text-white' : 'text-[#a78bfa]/70 group-hover:text-[#c4b5fd]')}
                  />
                  <span className="font-bold text-sm tracking-wide truncate">{item.name}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-[#7c3aed15] space-y-3">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#7c3aed10] border border-[#7c3aed20]">
            <UserAvatar
              profileImageUrl={user?.profile_image_url}
              profileImage={user?.profile_image}
              name="Avatar administrateur"
              initials={initials}
              className="w-9 h-9 rounded-lg object-cover border border-[#7c3aed40] shrink-0"
              fallbackClassName="w-9 h-9 rounded-lg bg-[#7c3aed] flex items-center justify-center font-black text-white text-xs shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-black text-white truncate">
                {fullName}
              </p>
              <p className="text-[10px] text-[#a78bfa] font-bold uppercase tracking-wider truncate">
                Espace Admin
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-500/25 text-red-400 hover:bg-red-500 hover:text-white transition-all duration-200 font-bold text-xs uppercase tracking-widest"
          >
            <LogOut size={15} />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-h-screen flex flex-col lg:ml-64 min-w-0">
        <header className="h-16 sm:h-20 border-b border-[#7c3aed20] sticky top-0 bg-[#0f172a]/90 backdrop-blur-xl z-40 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden p-2 text-[#a78bfa] hover:bg-[#7c3aed15] rounded-lg transition-colors"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#a78bfa] font-black hidden sm:block">
                Portail Administrateur
              </p>
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
                {currentSection}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/admin/profile')}
              aria-label="Mon profil administrateur"
              className="flex items-center gap-2.5 bg-[#7c3aed15] hover:bg-[#7c3aed] text-white px-3 py-1.5 rounded-xl border border-[#7c3aed30] transition-all active:scale-95"
            >
              <UserAvatar
                profileImageUrl={user?.profile_image_url}
                profileImage={user?.profile_image}
                name={fullName}
                initials={initials}
                className="w-7 h-7 rounded-lg object-cover"
                fallbackClassName="w-7 h-7 rounded-lg bg-[#7c3aed] flex items-center justify-center font-black text-white text-[10px]"
              />
              <span className="hidden sm:inline text-xs font-bold">
                {user?.first_name || 'Profil'}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
