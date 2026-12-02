import React, { useEffect, useRef, useState } from 'react';
import { User, Mail, Shield, Camera, Award, Phone, Globe, Edit, Save, X, Lock } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../api/services';
import { UserAvatar } from '../../components/UserAvatar';

export const AdminProfile: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    phone_number: user?.phone_number || '',
    country: user?.country || '',
    country_code: user?.country_code || '',
  });

  const [passwordForm, setPasswordForm] = useState({
    old_password: '',
    new_password: '',
    new_password_confirm: '',
  });

  useEffect(() => {
    setProfileForm({
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      phone_number: user?.phone_number || '',
      country: user?.country || '',
      country_code: user?.country_code || '',
    });
  }, [user]);

  const fullName = user ? `${user.first_name} ${user.last_name}`.trim() : '';
  const initials = user
    ? `${user.first_name?.charAt(0) || ''}${user.last_name?.charAt(0) || ''}`.toUpperCase() || 'AD'
    : 'AD';

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('');

    if (file.size > 2 * 1024 * 1024) {
      setError("L'image de profil ne doit pas dépasser 2 Mo.");
      e.target.value = '';
      return;
    }

    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (file.type && !allowed.includes(file.type.toLowerCase())) {
      setError('Format accepté : JPEG, PNG ou WEBP.');
      e.target.value = '';
      return;
    }

    setIsUploadingImage(true);
    try {
      const updatedUser = await authService.uploadProfileImage(file);
      updateUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setSuccess('Photo de profil mise à jour avec succès.');
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'envoi de la photo");
    } finally {
      setIsUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      const updatedUser = await authService.updateProfile(profileForm);
      updateUser(updatedUser);
      setSuccess('Profil mis à jour avec succès');
      setIsEditing(false);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la mise à jour du profil');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccess('');

    if (passwordForm.new_password !== passwordForm.new_password_confirm) {
      setError('Les mots de passe ne correspondent pas');
      setIsLoading(false);
      return;
    }

    try {
      await authService.changePassword(passwordForm);
      setSuccess('Mot de passe changé avec succès');
      setPasswordForm({
        old_password: '',
        new_password: '',
        new_password_confirm: '',
      });
      setIsChangingPassword(false);
    } catch (err: any) {
      setError(err.message || 'Erreur lors du changement de mot de passe');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase mb-1">
          Mon Profil Admin
        </h1>
        <p className="text-[#94a3b8] text-sm sm:text-base font-medium">
          Gérez vos informations personnelles et votre sécurité de compte.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-[#0a0f1d] border border-[#7c3aed20] p-6 sm:p-8 rounded-2xl flex flex-col items-center text-center shadow-2xl">
            <div className="relative group mb-5">
              <UserAvatar
                profileImageUrl={user?.profile_image_url}
                profileImage={user?.profile_image}
                name="Avatar administrateur"
                initials={initials}
                className="w-28 h-28 rounded-2xl object-cover shadow-xl shadow-[#7c3aed]/20 border border-[#7c3aed30]"
                fallbackClassName="w-28 h-28 rounded-2xl bg-gradient-to-br from-[#7c3aed] to-[#4f46e5] flex items-center justify-center font-black text-white text-4xl shadow-xl shadow-[#7c3aed]/20"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                className="hidden"
                aria-label="Choisir une photo de profil"
              />
              <button
                type="button"
                disabled={isUploadingImage}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Modifier la photo de profil"
                className="absolute -bottom-2 -right-2 p-2.5 bg-white text-[#7c3aed] rounded-xl shadow-lg hover:scale-105 transition-transform disabled:opacity-50"
              >
                <Camera size={15} />
              </button>
            </div>

            <h3 className="text-lg font-black text-white uppercase tracking-tight">
              {fullName || 'Administrateur'}
            </h3>
            <p className="text-[11px] text-[#a78bfa] font-black uppercase tracking-[0.2em] mt-1">
              Administrateur
            </p>

            <div className="w-full mt-6 pt-6 border-t border-[#7c3aed15] space-y-3">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-[#94a3b8] font-bold">Inscrit le :</span>
                <span className="text-white font-bold">
                  {user?.created_at ? new Date(user.created_at).toLocaleDateString('fr-FR') : 'N/A'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium">
              {success}
            </div>
          )}

          <div className="bg-[#0a0f1d] border border-[#7c3aed20] p-6 sm:p-8 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-black text-white uppercase tracking-wider flex items-center gap-2.5">
                <Shield className="text-[#a78bfa]" size={18} />
                Informations du compte
              </h2>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-[#7c3aed]/15 hover:bg-[#7c3aed] text-[#c4b5fd] hover:text-white rounded-xl font-black uppercase tracking-widest text-[10px] transition-colors"
                >
                  <Edit size={13} />
                  Modifier
                </button>
              )}
            </div>

            {isEditing ? (
              <form onSubmit={handleProfileSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label htmlFor="admin-firstname" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Prénom
                  </label>
                  <div className="flex items-center gap-3 bg-[#0f172a] border border-[#7c3aed20] p-3.5 rounded-xl">
                    <User size={15} className="text-[#a78bfa]" />
                    <input
                      id="admin-firstname"
                      type="text"
                      value={profileForm.first_name}
                      onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                      className="bg-transparent text-white font-bold text-sm w-full focus:outline-none"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-lastname" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Nom
                  </label>
                  <div className="flex items-center gap-3 bg-[#0f172a] border border-[#7c3aed20] p-3.5 rounded-xl">
                    <User size={15} className="text-[#a78bfa]" />
                    <input
                      id="admin-lastname"
                      type="text"
                      value={profileForm.last_name}
                      onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                      className="bg-transparent text-white font-bold text-sm w-full focus:outline-none"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-phone" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Téléphone
                  </label>
                  <div className="flex items-center gap-3 bg-[#0f172a] border border-[#7c3aed20] p-3.5 rounded-xl">
                    <Phone size={15} className="text-[#a78bfa]" />
                    <input
                      id="admin-phone"
                      type="text"
                      value={profileForm.phone_number}
                      onChange={(e) => setProfileForm({ ...profileForm, phone_number: e.target.value })}
                      className="bg-transparent text-white font-bold text-sm w-full focus:outline-none"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-country" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Pays
                  </label>
                  <div className="flex items-center gap-3 bg-[#0f172a] border border-[#7c3aed20] p-3.5 rounded-xl">
                    <Globe size={15} className="text-[#a78bfa]" />
                    <input
                      id="admin-country"
                      type="text"
                      value={profileForm.country}
                      onChange={(e) => setProfileForm({ ...profileForm, country: e.target.value })}
                      className="bg-transparent text-white font-bold text-sm w-full focus:outline-none"
                    />
                  </div>
                </div>
                <div className="md:col-span-2 flex gap-3 mt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 py-3 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Save size={14} />
                    {isLoading ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    disabled={isLoading}
                    className="flex-1 py-3 bg-[#1e293b] hover:bg-[#334155] text-white rounded-xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <X size={14} />
                    Annuler
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">Prénom</span>
                  <div className="flex items-center gap-3 bg-[#0f172a] border border-[#7c3aed15] p-3.5 rounded-xl">
                    <User size={15} className="text-[#a78bfa]" />
                    <span className="text-white font-bold text-sm">{user?.first_name || 'N/A'}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">Nom</span>
                  <div className="flex items-center gap-3 bg-[#0f172a] border border-[#7c3aed15] p-3.5 rounded-xl">
                    <User size={15} className="text-[#a78bfa]" />
                    <span className="text-white font-bold text-sm">{user?.last_name || 'N/A'}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">Email</span>
                  <div className="flex items-center gap-3 bg-[#0f172a] border border-[#7c3aed15] p-3.5 rounded-xl">
                    <Mail size={15} className="text-[#a78bfa]" />
                    <span className="text-white font-bold text-sm truncate">{user?.email || 'N/A'}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">Rôle</span>
                  <div className="flex items-center gap-3 bg-[#0f172a] border border-[#7c3aed15] p-3.5 rounded-xl">
                    <Award size={15} className="text-[#a78bfa]" />
                    <span className="text-white font-bold capitalize text-sm">{user?.role || 'N/A'}</span>
                  </div>
                </div>
                <div className="md:col-span-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsChangingPassword(true)}
                    className="w-full py-3 bg-[#7c3aed]/15 hover:bg-[#7c3aed] text-[#c4b5fd] hover:text-white rounded-xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2 border border-[#7c3aed30]"
                  >
                    <Lock size={14} />
                    Modifier le mot de passe
                  </button>
                </div>
              </div>
            )}
          </div>

          {isChangingPassword && (
            <div className="bg-[#0a0f1d] border border-[#7c3aed20] p-6 sm:p-8 rounded-2xl shadow-2xl">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-black text-white uppercase tracking-wider flex items-center gap-2.5">
                  <Lock className="text-[#a78bfa]" size={18} />
                  Changer le mot de passe
                </h2>
                <button
                  type="button"
                  onClick={() => setIsChangingPassword(false)}
                  aria-label="Fermer le formulaire de mot de passe"
                  className="p-2 bg-[#1e293b] hover:bg-[#334155] text-white rounded-xl transition-colors"
                >
                  <X size={15} />
                </button>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="admin-old-pwd" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Mot de passe actuel
                  </label>
                  <input
                    id="admin-old-pwd"
                    type="password"
                    value={passwordForm.old_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, old_password: e.target.value })}
                    className="w-full bg-[#0f172a] border border-[#7c3aed20] p-3.5 rounded-xl text-white font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-new-pwd" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Nouveau mot de passe
                  </label>
                  <input
                    id="admin-new-pwd"
                    type="password"
                    value={passwordForm.new_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                    className="w-full bg-[#0f172a] border border-[#7c3aed20] p-3.5 rounded-xl text-white font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-confirm-pwd" className="text-[10px] font-black text-[#94a3b8] uppercase tracking-widest">
                    Confirmer le nouveau mot de passe
                  </label>
                  <input
                    id="admin-confirm-pwd"
                    type="password"
                    value={passwordForm.new_password_confirm}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, new_password_confirm: e.target.value })
                    }
                    className="w-full bg-[#0f172a] border border-[#7c3aed20] p-3.5 rounded-xl text-white font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40"
                    required
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 py-3 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Save size={14} />
                    {isLoading ? 'Changement...' : 'Changer le mot de passe'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsChangingPassword(false)}
                    disabled={isLoading}
                    className="flex-1 py-3 bg-[#1e293b] hover:bg-[#334155] text-white rounded-xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2"
                  >
                    <X size={14} />
                    Annuler
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
