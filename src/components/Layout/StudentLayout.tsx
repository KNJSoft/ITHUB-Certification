import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../api/services';
import { UserAvatar } from '../UserAvatar';
import { CountryOnboardingModal } from '../CountryOnboardingModal';
import { Code2, LogOut, Menu, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { AnimatePresence, motion } from 'motion/react';

export const StudentLayout: React.FC = () => {
  const { user, logout, updateUser } = useAuthStore();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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
    setIsMobileMenuOpen(false);
    logout();
    navigate('/app/login');
  };

  const navItems = [
    { name: 'Apprendre', path: '/app/dashboard' },
    { name: 'Communauté', path: '/app/community' },
    { name: 'Certificats', path: '/app/certifications' },
    { name: 'Profil', path: '/app/profile' },
  ];

  const firstName = user?.first_name?.trim().split(' ')[0] || 'Étudiant';
  const fullName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || firstName : firstName;
  const initials = `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.toUpperCase() || 'IT';

  return (
    <div className="min-h-screen bg-[#08101e] text-[#f8fafc] flex flex-col">
      {/* Three-Zone Educational Top Navigation Bar */}
      <header className="h-16 border-b border-[#1e293b]/90 sticky top-0 bg-[#08101e]/90 backdrop-blur-md z-40">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Clean Brand Wordmark */}
          <NavLink
            to="/app/dashboard"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] rounded-lg"
          >
            <div className="w-8 h-8 bg-[#2563eb] rounded-lg flex items-center justify-center shrink-0">
              <Code2 size={17} className="text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight text-[#f8fafc] whitespace-nowrap">
              IT HUB
            </span>
          </NavLink>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-7">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    'relative py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] rounded-md',
                    isActive
                      ? 'text-[#f8fafc]'
                      : 'text-[#94a3b8] hover:text-[#f8fafc]',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.name}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-[#38bdf8] rounded-full"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Learner Profile & Sign Out */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/app/profile')}
              aria-label={`Ouvrir le profil de ${firstName}`}
              className="flex items-center gap-2.5 py-1.5 px-2 rounded-xl hover:bg-[#1e293b]/70 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
            >
              <UserAvatar
                profileImageUrl={user?.profile_image_url}
                profileImage={user?.profile_image}
                name={fullName}
                initials={initials}
                className="w-8 h-8 rounded-lg object-cover border border-[#334155] shrink-0"
                fallbackClassName="w-8 h-8 rounded-lg bg-[#2563eb] flex items-center justify-center font-bold text-white text-xs shrink-0"
              />
              <span className="hidden sm:inline text-sm font-medium text-[#e2e8f0] max-w-[140px] truncate">
                {firstName}
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Déconnexion"
              title="Déconnexion"
              className="hidden md:inline-flex items-center justify-center p-2 rounded-lg text-[#94a3b8] hover:text-red-400 hover:bg-red-500/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <LogOut size={17} />
            </button>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={isMobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={isMobileMenuOpen}
              className="md:hidden p-2 text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#1e293b] rounded-lg transition-colors"
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="md:hidden fixed inset-x-0 top-16 z-30 bg-[#0b1324] border-b border-[#1e293b] shadow-2xl"
          >
            <nav aria-label="Navigation mobile" className="px-4 py-4 space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'block px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-[#2563eb] text-white'
                        : 'text-[#cbd5e1] hover:bg-[#1e293b]',
                    )
                  }
                >
                  {item.name}
                </NavLink>
              ))}
              <div className="pt-2 mt-2 border-t border-[#1e293b]">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <LogOut size={16} />
                  <span>Déconnexion</span>
                </button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 w-full">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
          <Outlet />
        </div>
      </main>

      {/* Quiet Educational Footer */}
      <footer className="border-t border-[#1e293b]/70 py-6 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748b]">
          <span>IT HUB · Plateforme éducative & certifications tech</span>
          <span>Sessions Meet, évaluations chronométrées & attestations vérifiables</span>
        </div>
      </footer>

      <CountryOnboardingModal />
    </div>
  );
};
