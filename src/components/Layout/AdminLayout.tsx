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
  Activity,
  Shield,
  Award,
  Vote,
  Menu,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface NavGroup {
  label: string;
  items: Array<{
    name: string;
    path: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Pilotage',
    items: [
      { name: "Vue d'ensemble", path: '/admin/dashboard', icon: LayoutDashboard },
      { name: 'Activité récente', path: '/admin/activity', icon: Activity },
    ],
  },
  {
    label: 'Pédagogie & Communauté',
    items: [
      { name: 'Quiz & Examens', path: '/admin/quizzes', icon: FileText },
      { name: 'Badges & Points', path: '/admin/badges', icon: Award },
      { name: 'Communauté & Votes', path: '/admin/community', icon: Vote },
      { name: 'Utilisateurs', path: '/admin/users', icon: Users },
    ],
  },
  {
    label: 'Système',
    items: [
      { name: 'Sécurité', path: '/admin/security', icon: Shield },
      { name: 'Paramètres', path: '/admin/settings', icon: Settings },
    ],
  },
];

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

  const allItems = NAV_GROUPS.flatMap((g) => g.items);
  const currentSection =
    location.pathname.startsWith('/admin/profile')
      ? 'Mon profil'
      : allItems.find((item) => location.pathname.startsWith(item.path))?.name || 'Administration';

  const fullName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email : 'Administrateur';
  const initials =
    `${user?.first_name?.charAt(0) || ''}${user?.last_name?.charAt(0) || ''}`.toUpperCase() || 'AD';

  return (
    <div className="min-h-screen bg-[#080b14] text-[#f8fafc] flex">
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Admin Sidebar — Refined Violet Cockpit */}
      <aside
        className={cn(
          'w-64 border-r border-[#1e293b] flex flex-col fixed h-full bg-[#0d1220] z-50 transition-transform duration-200 lg:translate-x-0',
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#1e293b]">
          <NavLink
            to="/admin/dashboard"
            onClick={() => setIsSidebarOpen(false)}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <div className="w-8 h-8 bg-[#7c3aed] rounded-lg flex items-center justify-center shrink-0">
              <ShieldCheck size={17} className="text-white" />
            </div>
            <span className="font-bold text-base tracking-tight text-white">IT HUB</span>
            <span className="text-xs font-medium text-[#a78bfa]">Admin</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Fermer le menu"
            className="lg:hidden p-1.5 text-[#94a3b8] hover:text-white hover:bg-[#1e293b] rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <nav aria-label="Navigation administrateur" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-3 pb-1 text-[11px] font-semibold text-[#64748b] tracking-tight">
                {group.label}
              </p>
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsSidebarOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap',
                      isActive
                        ? 'bg-[#7c3aed]/18 text-[#f5f3ff] border border-[#7c3aed]/35'
                        : 'text-[#94a3b8] hover:bg-[#1e293b]/70 hover:text-[#f8fafc] border border-transparent',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        size={16}
                        className={cn(
                          'shrink-0',
                          isActive ? 'text-[#a78bfa]' : 'text-[#64748b]',
                        )}
                      />
                      <span className="truncate">{item.name}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[#1e293b] space-y-2">
          <button
            type="button"
            onClick={() => {
              setIsSidebarOpen(false);
              navigate('/admin/profile');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#1e293b]/70 transition-colors text-left"
          >
            <UserAvatar
              profileImageUrl={user?.profile_image_url}
              profileImage={user?.profile_image}
              name={fullName}
              initials={initials}
              className="w-8 h-8 rounded-lg object-cover border border-[#7c3aed]/40 shrink-0"
              fallbackClassName="w-8 h-8 rounded-lg bg-[#7c3aed] flex items-center justify-center font-bold text-white text-xs shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#f8fafc] truncate">{fullName}</p>
              <p className="text-[11px] text-[#a78bfa] truncate">Mon profil</p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#94a3b8] hover:text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut size={15} />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-h-screen flex flex-col lg:ml-64 min-w-0">
        <header className="h-16 border-b border-[#1e293b] sticky top-0 bg-[#080b14]/90 backdrop-blur-md z-30 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden p-2 text-[#94a3b8] hover:text-white hover:bg-[#1e293b] rounded-lg transition-colors"
            >
              <Menu size={19} />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#64748b] hidden sm:inline whitespace-nowrap">Administration</span>
              <span aria-hidden="true" className="text-[#475569] hidden sm:inline">/</span>
              <span className="font-semibold text-[#f8fafc] truncate">{currentSection}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/admin/profile')}
              aria-label="Mon profil administrateur"
              className="flex items-center gap-2 py-1.5 px-2.5 rounded-lg bg-[#0f1524] hover:bg-[#1e293b] border border-[#1e293b] hover:border-[#7c3aed]/40 transition-colors whitespace-nowrap shrink-0"
            >
              <UserAvatar
                profileImageUrl={user?.profile_image_url}
                profileImage={user?.profile_image}
                name={fullName}
                initials={initials}
                className="w-6 h-6 rounded-md object-cover"
                fallbackClassName="w-6 h-6 rounded-md bg-[#7c3aed] flex items-center justify-center font-bold text-white text-[10px]"
              />
              <span className="hidden sm:inline text-xs font-medium text-[#e2e8f0]">
                {user?.first_name || 'Profil'}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 md:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
