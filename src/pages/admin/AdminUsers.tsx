import React, { useEffect, useState } from 'react';
import { adminService } from '../../api/services';
import { UserListItem } from '../../api/types';
import { ConfirmModal } from '../../components/ConfirmModal';
import { UserAvatar } from '../../components/UserAvatar';
import { CountrySelect } from '../../components/CountrySelect';
import { downloadCsv, filterUsersList } from '../../utils/adminExport';
import {
  Search,
  User,
  Activity,
  Award,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Download,
  UserPlus,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

const EMPTY_USER_FORM = {
  email: '',
  first_name: '',
  last_name: '',
  phone_number: '',
  country: '',
  country_code: '',
  password: '',
  password_confirm: '',
  role: 'student',
  is_verified: false,
  is_active: true,
};

export const AdminUsers: React.FC = () => {
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'admin'>('all');
  const [certifiedFilter, setCertifiedFilter] = useState<'all' | 'yes' | 'no'>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserListItem | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [pagination, setPagination] = useState({
    count: 0,
    next: null as string | null,
    previous: null as string | null,
    page: 1,
  });

  const [newUser, setNewUser] = useState(EMPTY_USER_FORM);

  const fetchUsersPage = async (
    pageNum: number,
    filtersOverride?: { role?: string; certified?: string; search?: string }
  ) => {
    const activeFilters = filtersOverride || {
      role: roleFilter,
      certified: certifiedFilter,
      search: searchTerm,
    };
    const data = await adminService.getUsers(pageNum, 10, activeFilters);
    const rows = Array.isArray(data) ? data : data?.results || [];
    setUsers(rows);
    setPagination({
      count: data?.count ?? rows.length,
      next: data?.next || null,
      previous: data?.previous || null,
      page: pageNum,
    });
  };

  useEffect(() => {
    const loadInitial = async () => {
      try {
        await fetchUsersPage(1);
      } catch (err: any) {
        setPageError(err.message || 'Erreur lors de la récupération des utilisateurs');
      } finally {
        setLoading(false);
      }
    };
    loadInitial();
  }, []);

  const handleFilterChange = async (
    nextRole: 'all' | 'student' | 'admin',
    nextCert: 'all' | 'yes' | 'no',
    nextSearch: string
  ) => {
    setRoleFilter(nextRole);
    setCertifiedFilter(nextCert);
    setSearchTerm(nextSearch);
    try {
      await fetchUsersPage(1, { role: nextRole, certified: nextCert, search: nextSearch });
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors du filtrage des utilisateurs');
    }
  };

  const handlePageChange = async (newPage: number) => {
    setLoading(true);
    setPageError('');
    try {
      await fetchUsersPage(newPage);
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors de la récupération des utilisateurs');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async () => {
    if (!newUser.email.trim() || !newUser.first_name.trim() || !newUser.last_name.trim() || !newUser.password) {
      setModalError('Veuillez remplir tous les champs obligatoires.');
      return;
    }
    if (newUser.password !== newUser.password_confirm) {
      setModalError('Les mots de passe ne correspondent pas.');
      return;
    }
    setSubmitting(true);
    setModalError('');
    try {
      await adminService.createUser(newUser);
      setIsModalOpen(false);
      setNewUser(EMPTY_USER_FORM);
      await fetchUsersPage(1);
      setFeedback('Utilisateur créé avec succès.');
    } catch (err: any) {
      setModalError(err.message || 'Erreur lors de la création de l\'utilisateur');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;
    if (!newUser.email.trim() || !newUser.first_name.trim() || !newUser.last_name.trim()) {
      setModalError('Le prénom, le nom et l\'email sont obligatoires.');
      return;
    }
    setSubmitting(true);
    setModalError('');
    try {
      const updateData: Record<string, any> = {
        email: newUser.email.trim(),
        first_name: newUser.first_name.trim(),
        last_name: newUser.last_name.trim(),
        phone_number: newUser.phone_number,
        country: newUser.country,
        country_code: newUser.country_code,
        role: newUser.role,
        is_verified: newUser.is_verified,
        is_active: newUser.is_active,
      };
      if (newUser.password && newUser.password.trim() !== '') {
        updateData.password = newUser.password;
        updateData.password_confirm = newUser.password_confirm;
      }

      await adminService.updateUser(editingUser.id, updateData);
      setIsModalOpen(false);
      setEditingUser(null);
      setNewUser(EMPTY_USER_FORM);
      await fetchUsersPage(pagination.page);
      setFeedback('Utilisateur mis à jour.');
    } catch (err: any) {
      setModalError(err.message || 'Erreur lors de la mise à jour de l\'utilisateur');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    setPageError('');
    try {
      await adminService.deleteUser(userToDelete.id);
      setFeedback(`Compte ${userToDelete.email} supprimé.`);
      setUserToDelete(null);
      await fetchUsersPage(pagination.page);
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors de la suppression de l\'utilisateur');
    } finally {
      setDeleting(false);
    }
  };

  const handleEditUser = (user: UserListItem) => {
    setEditingUser(user);
    setModalError('');
    setNewUser({
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      phone_number: user.phone_number || '',
      country: user.country || '',
      country_code: user.country_code || '',
      password: '',
      password_confirm: '',
      role: user.role || 'student',
      is_verified: Boolean(user.is_verified),
      is_active: user.is_active !== undefined ? user.is_active : true,
    });
    setIsModalOpen(true);
  };

  const handleExportCsv = async () => {
    setExporting(true);
    setPageError('');
    try {
      const data = await adminService.getUsers(1, 500, {
        role: roleFilter,
        certified: certifiedFilter,
        search: searchTerm,
      });
      const allUsers: UserListItem[] = Array.isArray(data) ? data : data?.results || [];
      const filtered = filterUsersList(allUsers, {
        search: searchTerm,
        role: roleFilter,
        certified: certifiedFilter,
      });
      downloadCsv(
        'utilisateurs-ithub',
        ['Prénom', 'Nom', 'Email', 'Rôle', 'Certifications', 'Vérifié', 'Actif', 'Date inscription'],
        filtered.map((u) => [
          u.first_name,
          u.last_name,
          u.email,
          u.role,
          u.certifications_count || 0,
          u.is_verified ? 'Oui' : 'Non',
          u.is_active === false ? 'Non' : 'Oui',
          u.created_at ? new Date(u.created_at).toLocaleDateString('fr-FR') : '',
        ])
      );
    } catch (err: any) {
      setPageError(err.message || 'Erreur lors de l\'export CSV');
    } finally {
      setExporting(false);
    }
  };

  const displayedUsers = filterUsersList(users, {
    search: searchTerm,
    role: roleFilter,
    certified: certifiedFilter,
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-12 h-12 border-4 border-[#7c3aed] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#7c3aed]/15 rounded-lg border border-[#7c3aed]/25">
              <User className="text-[#a78bfa]" size={20} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase">
              Utilisateurs
            </h1>
          </div>
          <p className="text-[#94a3b8] text-sm sm:text-base font-medium mt-1">
            Registre complet des comptes, rôles et certifications obtenues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-3 bg-[#0a0f1d] border border-[#7c3aed30] hover:border-[#7c3aed] text-[#c4b5fd] hover:text-white rounded-xl text-xs font-black uppercase tracking-widest transition-colors disabled:opacity-50"
          >
            <Download size={15} />
            <span>{exporting ? 'Export...' : 'Exporter CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingUser(null);
              setModalError('');
              setNewUser(EMPTY_USER_FORM);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#7c3aed] text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-[#7c3aed]/25 hover:bg-[#6d28d9] transition-all active:scale-95"
          >
            <UserPlus size={15} />
            <span>Ajouter un utilisateur</span>
          </button>
        </div>
      </header>

      {pageError && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {pageError}
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium">
          {feedback}
        </div>
      )}

      <div className="bg-[#0a0f1d] border border-[#7c3aed20] rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-4 sm:p-6 border-b border-[#7c3aed15] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative max-w-md w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#64748b]" size={16} />
            <input
              type="text"
              aria-label="Rechercher un utilisateur"
              placeholder="Rechercher par nom ou email..."
              value={searchTerm}
              onChange={(e) => handleFilterChange(roleFilter, certifiedFilter, e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-[#0f172a] border border-[#7c3aed20] rounded-xl text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 transition-all font-medium placeholder:text-[#64748b] text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filtrer par rôle"
              value={roleFilter}
              onChange={(e) =>
                handleFilterChange(e.target.value as 'all' | 'student' | 'admin', certifiedFilter, searchTerm)
              }
              className="px-4 py-2.5 bg-[#0f172a] border border-[#7c3aed20] rounded-xl text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
            >
              <option value="all">Tous les rôles</option>
              <option value="student">Étudiants</option>
              <option value="admin">Administrateurs</option>
            </select>

            <select
              aria-label="Filtrer par certification"
              value={certifiedFilter}
              onChange={(e) =>
                handleFilterChange(roleFilter, e.target.value as 'all' | 'yes' | 'no', searchTerm)
              }
              className="px-4 py-2.5 bg-[#0f172a] border border-[#7c3aed20] rounded-xl text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
            >
              <option value="all">Toutes certifications</option>
              <option value="yes">Certifiés uniquement</option>
              <option value="no">Sans certification</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0a0f1d] text-[10px] font-black uppercase tracking-[0.2em] text-[#94a3b8] border-b border-[#7c3aed15]">
                <th className="px-6 py-4">Utilisateur</th>
                <th className="px-4 py-4 hidden sm:table-cell">Email</th>
                <th className="px-4 py-4 text-center">Certifications</th>
                <th className="px-4 py-4 text-center hidden md:table-cell">Inscription</th>
                <th className="px-4 py-4 text-center hidden sm:table-cell">Rôle</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#7c3aed10]">
              {displayedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-[#64748b]">
                    Aucun utilisateur trouvé pour ce filtre.
                  </td>
                </tr>
              ) : (
                displayedUsers.map((u) => (
                  <tr key={u.id} className="group hover:bg-[#7c3aed08] transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <UserAvatar
                          profileImageUrl={u.profile_image_url}
                          profileImage={u.profile_image}
                          name={`${u.first_name} ${u.last_name}`}
                          initials={(u.first_name?.charAt(0) || u.email.charAt(0)).toUpperCase()}
                          className="w-10 h-10 rounded-xl object-cover border border-[#7c3aed30] shrink-0"
                          fallbackClassName="w-10 h-10 bg-gradient-to-br from-[#7c3aed] to-[#4f46e5] rounded-xl flex items-center justify-center font-black text-white text-xs shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-white text-sm truncate">
                            {u.first_name} {u.last_name}
                          </p>
                          <p className="text-[11px] text-[#94a3b8] sm:hidden truncate">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[#cbd5e1] font-medium text-sm hidden sm:table-cell">
                      {u.email}
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className="inline-flex items-center gap-1 bg-[#7c3aed15] text-[#c4b5fd] text-xs font-black px-3 py-1 rounded-full border border-[#7c3aed25] tabular-nums">
                        <Award size={12} />
                        {u.certifications_count || 0}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center hidden md:table-cell">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94a3b8]">
                        <Activity size={12} />
                        <span>{u.created_at ? new Date(u.created_at).toLocaleDateString('fr-FR') : 'N/A'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center hidden sm:table-cell">
                      <span
                        className={cn(
                          'px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border',
                          u.role === 'admin'
                            ? 'bg-[#7c3aed]/20 text-[#c4b5fd] border-[#7c3aed]/35'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        )}
                      >
                        {u.role === 'admin' ? 'Admin' : 'Étudiant'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditUser(u)}
                          aria-label={`Modifier ${u.email}`}
                          className="p-2.5 bg-[#0f172a] hover:bg-[#7c3aed] text-[#94a3b8] hover:text-white rounded-xl border border-[#7c3aed20] transition-colors"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setUserToDelete(u)}
                          aria-label={`Supprimer ${u.email}`}
                          className="p-2.5 bg-[#0f172a] hover:bg-red-600 text-[#94a3b8] hover:text-white rounded-xl border border-[#7c3aed20] transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 sm:p-6 bg-[#0f172a]/50 border-t border-[#7c3aed15] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs font-bold text-[#94a3b8] uppercase tracking-wider tabular-nums">
            {pagination.count} utilisateur{pagination.count > 1 ? 's' : ''} au total
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={!pagination.previous}
              aria-label="Page précédente"
              className="px-4 py-2 bg-[#0a0f1d] border border-[#7c3aed20] text-[#f8fafc] rounded-xl text-xs font-bold hover:border-[#7c3aed] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
            >
              <ChevronLeft size={14} />
              <span className="hidden sm:inline">Précédent</span>
            </button>
            <span className="text-xs font-bold text-[#94a3b8] px-3 tabular-nums">
              Page {pagination.page}
            </span>
            <button
              type="button"
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={!pagination.next}
              aria-label="Page suivante"
              className="px-4 py-2 bg-[#0a0f1d] border border-[#7c3aed20] text-[#f8fafc] rounded-xl text-xs font-bold hover:border-[#7c3aed] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
            >
              <span className="hidden sm:inline">Suivant</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Créer/Modifier Utilisateur */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-[#0a0f1d] border border-[#7c3aed35] w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="p-6 border-b border-[#7c3aed15] flex justify-between items-center">
              <div>
                <h2 id="user-modal-title" className="text-xl font-black text-white uppercase tracking-tight">
                  {editingUser ? "Modifier l'Utilisateur" : 'Créer un Nouvel Utilisateur'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-1">
                  {editingUser
                    ? "Mettez à jour les informations et permissions du compte."
                    : 'Configurez le compte étudiant ou administrateur.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Fermer la fenêtre"
                className="w-9 h-9 rounded-full bg-[#7c3aed15] text-[#c4b5fd] flex items-center justify-center hover:bg-[#7c3aed] hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {modalError && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="user-firstname" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Prénom
                  </label>
                  <input
                    id="user-firstname"
                    type="text"
                    placeholder="John"
                    className="w-full bg-[#0f172a] border border-[#7c3aed20] px-4 py-3 rounded-xl text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
                    value={newUser.first_name}
                    onChange={(e) => setNewUser({ ...newUser, first_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="user-lastname" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Nom
                  </label>
                  <input
                    id="user-lastname"
                    type="text"
                    placeholder="Doe"
                    className="w-full bg-[#0f172a] border border-[#7c3aed20] px-4 py-3 rounded-xl text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
                    value={newUser.last_name}
                    onChange={(e) => setNewUser({ ...newUser, last_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="user-email" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                  Email
                </label>
                <input
                  id="user-email"
                  type="email"
                  placeholder="john.doe@example.com"
                  className="w-full bg-[#0f172a] border border-[#7c3aed20] px-4 py-3 rounded-xl text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="user-phone" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Téléphone
                  </label>
                  <input
                    id="user-phone"
                    type="text"
                    placeholder="+229..."
                    className="w-full bg-[#0f172a] border border-[#7c3aed20] px-4 py-3 rounded-xl text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
                    value={newUser.phone_number}
                    onChange={(e) => setNewUser({ ...newUser, phone_number: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="user-country" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Pays
                  </label>
                  <CountrySelect
                    id="user-country"
                    variant="admin"
                    value={newUser.country}
                    countryCode={newUser.country_code}
                    onChange={(name, code) =>
                      setNewUser({ ...newUser, country: name, country_code: code })
                    }
                    className="py-3 bg-[#0f172a] font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="user-role" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                  Rôle
                </label>
                <select
                  id="user-role"
                  className="w-full bg-[#0f172a] border border-[#7c3aed20] px-4 py-3 rounded-xl text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                >
                  <option value="student">Étudiant</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {editingUser && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center gap-3 p-3.5 bg-[#0f172a] border border-[#7c3aed20] rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUser.is_verified}
                      onChange={(e) => setNewUser({ ...newUser, is_verified: e.target.checked })}
                      className="w-4 h-4 accent-[#7c3aed]"
                    />
                    <span className="text-sm font-bold text-[#f8fafc]">Email vérifié</span>
                  </label>
                  <label className="flex items-center gap-3 p-3.5 bg-[#0f172a] border border-[#7c3aed20] rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUser.is_active}
                      onChange={(e) => setNewUser({ ...newUser, is_active: e.target.checked })}
                      className="w-4 h-4 accent-[#7c3aed]"
                    />
                    <span className="text-sm font-bold text-[#f8fafc]">Compte actif</span>
                  </label>
                </div>
              )}

              {!editingUser && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="user-password" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                      Mot de passe
                    </label>
                    <input
                      id="user-password"
                      type="password"
                      placeholder="••••••••"
                      className="w-full bg-[#0f172a] border border-[#7c3aed20] px-4 py-3 rounded-xl text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="user-password-confirm" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                      Confirmer le mot de passe
                    </label>
                    <input
                      id="user-password-confirm"
                      type="password"
                      placeholder="••••••••"
                      className="w-full bg-[#0f172a] border border-[#7c3aed20] px-4 py-3 rounded-xl text-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 text-sm"
                      value={newUser.password_confirm}
                      onChange={(e) => setNewUser({ ...newUser, password_confirm: e.target.value })}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-[#7c3aed15] flex gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-3 bg-[#0f172a] border border-[#7c3aed20] text-[#cbd5e1] rounded-xl font-black uppercase tracking-widest text-xs hover:border-[#7c3aed] transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={editingUser ? handleUpdateUser : handleCreateUser}
                disabled={submitting}
                className="flex-[2] py-3 bg-[#7c3aed] text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-lg shadow-[#7c3aed]/20 hover:bg-[#6d28d9] transition-all disabled:opacity-50"
              >
                {submitting ? 'Traitement...' : editingUser ? 'Mettre à jour' : "Créer l'utilisateur"}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(userToDelete)}
        title="Supprimer cet utilisateur ?"
        message={`Voulez-vous vraiment supprimer le compte ${userToDelete?.email || ''} ? Cette action est irréversible.`}
        confirmLabel="Supprimer"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setUserToDelete(null)}
      />
    </div>
  );
};
