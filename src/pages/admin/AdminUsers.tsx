import React, { useEffect, useState } from 'react';
import { adminService } from '../../api/services';
import { UserListItem } from '../../api/types';
import { ConfirmModal } from '../../components/ConfirmModal';
import { UserAvatar } from '../../components/UserAvatar';
import { CountrySelect } from '../../components/CountrySelect';
import { downloadCsv, filterUsersList } from '../../utils/adminExport';
import {
  Search,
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
    filtersOverride?: { role?: string; certified?: string; search?: string },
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
    nextSearch: string,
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
      setModalError(err.message || "Erreur lors de la création de l'utilisateur");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;
    if (!newUser.email.trim() || !newUser.first_name.trim() || !newUser.last_name.trim()) {
      setModalError("Le prénom, le nom et l'email sont obligatoires.");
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
      setModalError(err.message || "Erreur lors de la mise à jour de l'utilisateur");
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
      setPageError(err.message || "Erreur lors de la suppression de l'utilisateur");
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
        ]),
      );
    } catch (err: any) {
      setPageError(err.message || "Erreur lors de l'export CSV");
    } finally {
      setExporting(false);
    }
  };

  const displayedUsers = filterUsersList(users, {
    search: searchTerm,
    role: roleFilter,
    certified: certifiedFilter,
  });

  const inputClass =
    'w-full bg-[#080b14] border border-[#1e293b] px-3.5 py-2.5 rounded-lg text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50';

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement des utilisateurs">
        <div className="h-12 w-72 bg-[#161f33] rounded-lg animate-pulse" />
        <div className="h-96 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#1e293b]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc]">
            Utilisateurs
          </h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            Registre complet des comptes, rôles et certifications obtenues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0f1524] border border-[#1e293b] hover:border-[#7c3aed]/50 text-[#c4b5fd] hover:text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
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
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#7c3aed] text-white rounded-xl text-sm font-semibold shadow-md shadow-[#7c3aed]/20 hover:bg-[#6d28d9] transition-colors whitespace-nowrap"
          >
            <UserPlus size={15} />
            <span>Ajouter un utilisateur</span>
          </button>
        </div>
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
        <div className="p-4 sm:p-5 border-b border-[#1e293b] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" size={15} />
            <input
              type="search"
              aria-label="Rechercher un utilisateur"
              placeholder="Rechercher par nom ou email..."
              value={searchTerm}
              onChange={(e) => handleFilterChange(roleFilter, certifiedFilter, e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-sm text-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 placeholder:text-[#64748b]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filtrer par rôle"
              value={roleFilter}
              onChange={(e) =>
                handleFilterChange(e.target.value as 'all' | 'student' | 'admin', certifiedFilter, searchTerm)
              }
              className="px-3.5 py-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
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
              className="px-3.5 py-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50"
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
              <tr className="text-xs font-medium text-[#94a3b8] border-b border-[#1e293b]">
                <th className="px-5 py-3.5">Utilisateur</th>
                <th className="px-4 py-3.5 hidden sm:table-cell">Email</th>
                <th className="px-4 py-3.5 text-center">Certifications</th>
                <th className="px-4 py-3.5 text-center hidden md:table-cell">Inscription</th>
                <th className="px-4 py-3.5 text-center hidden sm:table-cell">Rôle</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e293b]/80 text-sm">
              {displayedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-[#64748b]">
                    Aucun utilisateur trouvé pour ce filtre.
                  </td>
                </tr>
              ) : (
                displayedUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#7c3aed]/[0.04] transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          profileImageUrl={u.profile_image_url}
                          profileImage={u.profile_image}
                          name={`${u.first_name} ${u.last_name}`}
                          initials={(u.first_name?.charAt(0) || u.email.charAt(0)).toUpperCase()}
                          className="w-9 h-9 rounded-lg object-cover border border-[#7c3aed]/30 shrink-0"
                          fallbackClassName="w-9 h-9 bg-[#7c3aed] rounded-lg flex items-center justify-center font-bold text-white text-xs shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {u.first_name} {u.last_name}
                          </p>
                          <p className="text-xs text-[#94a3b8] sm:hidden truncate">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#cbd5e1] text-xs sm:text-sm hidden sm:table-cell">
                      {u.email}
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono tabular-nums text-xs font-semibold text-[#c4b5fd]">
                      <span className="inline-flex items-center gap-1">
                        <Award size={13} className="text-[#a78bfa]" />
                        {u.certifications_count || 0}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center hidden md:table-cell text-xs font-mono tabular-nums text-[#94a3b8]">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString('fr-FR') : 'N/A'}
                    </td>
                    <td className="px-4 py-3.5 text-center hidden sm:table-cell text-xs font-semibold">
                      <span className={u.role === 'admin' ? 'text-[#a78bfa]' : 'text-[#94a3b8]'}>
                        {u.role === 'admin' ? 'Admin' : 'Étudiant'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditUser(u)}
                          aria-label={`Modifier ${u.email}`}
                          className="p-2 bg-[#080b14] hover:bg-[#7c3aed] text-[#94a3b8] hover:text-white rounded-lg border border-[#1e293b] transition-colors"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setUserToDelete(u)}
                          aria-label={`Supprimer ${u.email}`}
                          className="p-2 bg-[#080b14] hover:bg-red-600 text-[#94a3b8] hover:text-white rounded-lg border border-[#1e293b] transition-colors"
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

        <div className="px-5 py-3.5 bg-[#0d1220] border-t border-[#1e293b] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-medium text-[#94a3b8] font-mono tabular-nums">
            {pagination.count} utilisateur{pagination.count > 1 ? 's' : ''} au total
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={!pagination.previous}
              aria-label="Page précédente"
              className="px-3 py-1.5 bg-[#080b14] border border-[#1e293b] text-[#f8fafc] rounded-lg text-xs font-semibold hover:border-[#7c3aed]/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1"
            >
              <ChevronLeft size={14} />
              <span className="hidden sm:inline">Précédent</span>
            </button>
            <span className="text-xs font-mono font-medium text-[#94a3b8] px-2 tabular-nums">
              Page {pagination.page}
            </span>
            <button
              type="button"
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={!pagination.next}
              aria-label="Page suivante"
              className="px-3 py-1.5 bg-[#080b14] border border-[#1e293b] text-[#f8fafc] rounded-lg text-xs font-semibold hover:border-[#7c3aed]/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1"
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
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-[#0f1524] border border-[#1e293b] w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-[#1e293b] flex justify-between items-center">
              <div>
                <h2 id="user-modal-title" className="text-lg font-bold text-white">
                  {editingUser ? "Modifier l'utilisateur" : 'Créer un nouvel utilisateur'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  {editingUser
                    ? 'Mettez à jour les informations et permissions du compte.'
                    : 'Configurez le compte étudiant ou administrateur.'}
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

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {modalError && (
                <div className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="user-firstname" className="text-xs font-medium text-[#cbd5e1]">
                    Prénom
                  </label>
                  <input
                    id="user-firstname"
                    type="text"
                    placeholder="John"
                    className={inputClass}
                    value={newUser.first_name}
                    onChange={(e) => setNewUser({ ...newUser, first_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="user-lastname" className="text-xs font-medium text-[#cbd5e1]">
                    Nom
                  </label>
                  <input
                    id="user-lastname"
                    type="text"
                    placeholder="Doe"
                    className={inputClass}
                    value={newUser.last_name}
                    onChange={(e) => setNewUser({ ...newUser, last_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="user-email" className="text-xs font-medium text-[#cbd5e1]">
                  Email
                </label>
                <input
                  id="user-email"
                  type="email"
                  placeholder="john.doe@example.com"
                  className={inputClass}
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="user-phone" className="text-xs font-medium text-[#cbd5e1]">
                    Téléphone
                  </label>
                  <input
                    id="user-phone"
                    type="text"
                    placeholder="+229..."
                    className={inputClass}
                    value={newUser.phone_number}
                    onChange={(e) => setNewUser({ ...newUser, phone_number: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="user-country" className="text-xs font-medium text-[#cbd5e1]">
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
                    className="py-2.5 bg-[#080b14]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="user-role" className="text-xs font-medium text-[#cbd5e1]">
                  Rôle
                </label>
                <select
                  id="user-role"
                  className={inputClass}
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                >
                  <option value="student">Étudiant</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {editingUser && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center gap-3 p-3 bg-[#080b14] border border-[#1e293b] rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUser.is_verified}
                      onChange={(e) => setNewUser({ ...newUser, is_verified: e.target.checked })}
                      className="w-4 h-4 accent-[#7c3aed]"
                    />
                    <span className="text-sm font-medium text-[#f8fafc]">Email vérifié</span>
                  </label>
                  <label className="flex items-center gap-3 p-3 bg-[#080b14] border border-[#1e293b] rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUser.is_active}
                      onChange={(e) => setNewUser({ ...newUser, is_active: e.target.checked })}
                      className="w-4 h-4 accent-[#7c3aed]"
                    />
                    <span className="text-sm font-medium text-[#f8fafc]">Compte actif</span>
                  </label>
                </div>
              )}

              {!editingUser && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="user-password" className="text-xs font-medium text-[#cbd5e1]">
                      Mot de passe
                    </label>
                    <input
                      id="user-password"
                      type="password"
                      placeholder="••••••••"
                      className={inputClass}
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="user-password-confirm" className="text-xs font-medium text-[#cbd5e1]">
                      Confirmer le mot de passe
                    </label>
                    <input
                      id="user-password-confirm"
                      type="password"
                      placeholder="••••••••"
                      className={inputClass}
                      value={newUser.password_confirm}
                      onChange={(e) => setNewUser({ ...newUser, password_confirm: e.target.value })}
                    />
                  </div>
                </div>
              )}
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
                onClick={editingUser ? handleUpdateUser : handleCreateUser}
                disabled={submitting}
                className="px-5 py-2.5 bg-[#7c3aed] text-white rounded-xl font-semibold text-sm hover:bg-[#6d28d9] transition-colors disabled:opacity-50"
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
