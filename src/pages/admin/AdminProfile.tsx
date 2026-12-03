import React, { useEffect, useRef, useState } from 'react';
import { User, Mail, Shield, Camera, Award, Phone, Edit, Save, X, Lock, Globe } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../api/services';
import { UserAvatar } from '../../components/UserAvatar';
import { CountrySelect } from '../../components/CountrySelect';
import { formatCountryDisplay } from '../../utils/countries';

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

  const inputClass =
    'w-full bg-[#080b14] border border-[#1e293b] px-3.5 py-2.5 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header className="pb-5 border-b border-[#1e293b]">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Mon profil administrateur
        </h1>
        <p className="text-[#94a3b8] text-sm mt-1">
          Gérez vos informations personnelles et la sécurité de votre compte.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-[#0f1524] border border-[#1e293b] p-6 rounded-xl flex flex-col items-center text-center">
            <div className="relative group mb-4">
              <UserAvatar
                profileImageUrl={user?.profile_image_url}
                profileImage={user?.profile_image}
                name="Avatar administrateur"
                initials={initials}
                className="w-24 h-24 rounded-2xl object-cover border border-[#7c3aed]/40"
                fallbackClassName="w-24 h-24 rounded-2xl bg-[#7c3aed] flex items-center justify-center font-bold text-white text-3xl"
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
                className="absolute -bottom-2 -right-2 p-2 bg-white text-[#7c3aed] rounded-xl shadow-md hover:scale-105 transition-transform disabled:opacity-50"
              >
                <Camera size={14} />
              </button>
            </div>

            <h3 className="text-base font-bold text-white">{fullName || 'Administrateur'}</h3>
            <p className="text-xs text-[#a78bfa] font-medium mt-0.5">Administrateur IT HUB</p>

            <div className="w-full mt-5 pt-5 border-t border-[#1e293b] flex items-center justify-between text-xs">
              <span className="text-[#94a3b8]">Inscrit le</span>
              <span className="text-white font-mono tabular-nums">
                {user?.created_at ? new Date(user.created_at).toLocaleDateString('fr-FR') : 'N/A'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {error && (
            <div role="alert" className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
              {error}
            </div>
          )}
          {success && (
            <div role="status" className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium">
              {success}
            </div>
          )}

          <div className="bg-[#0f1524] border border-[#1e293b] p-6 rounded-xl">
            <div className="flex items-center justify-between mb-5 pb-4 border-b border-[#1e293b]">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Shield className="text-[#a78bfa]" size={17} />
                <span>Informations du compte</span>
              </h2>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#080b14] hover:bg-[#7c3aed] text-[#c4b5fd] hover:text-white border border-[#1e293b] rounded-lg font-semibold text-xs transition-colors"
                >
                  <Edit size={13} />
                  <span>Modifier</span>
                </button>
              )}
            </div>

            {isEditing ? (
              <form onSubmit={handleProfileSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="admin-firstname" className="text-xs font-medium text-[#cbd5e1]">
                    Prénom
                  </label>
                  <input
                    id="admin-firstname"
                    type="text"
                    value={profileForm.first_name}
                    onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-lastname" className="text-xs font-medium text-[#cbd5e1]">
                    Nom
                  </label>
                  <input
                    id="admin-lastname"
                    type="text"
                    value={profileForm.last_name}
                    onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-phone" className="text-xs font-medium text-[#cbd5e1]">
                    Téléphone
                  </label>
                  <input
                    id="admin-phone"
                    type="text"
                    value={profileForm.phone_number}
                    onChange={(e) => setProfileForm({ ...profileForm, phone_number: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-country" className="text-xs font-medium text-[#cbd5e1]">
                    Pays
                  </label>
                  <CountrySelect
                    id="admin-country"
                    variant="admin"
                    value={profileForm.country}
                    countryCode={profileForm.country_code}
                    onChange={(name, code) =>
                      setProfileForm({ ...profileForm, country: name, country_code: code })
                    }
                    className="py-2.5 bg-[#080b14]"
                  />
                </div>
                <div className="md:col-span-2 flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    disabled={isLoading}
                    className="px-4 py-2 bg-[#080b14] border border-[#1e293b] text-[#cbd5e1] rounded-lg font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <X size={14} />
                    <span>Annuler</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-4 py-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-lg font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{isLoading ? 'Enregistrement...' : 'Enregistrer'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <User size={13} />
                    <span>Prénom</span>
                  </dt>
                  <dd className="font-semibold text-white">{user?.first_name || 'N/A'}</dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <User size={13} />
                    <span>Nom</span>
                  </dt>
                  <dd className="font-semibold text-white">{user?.last_name || 'N/A'}</dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <Mail size={13} />
                    <span>Email</span>
                  </dt>
                  <dd className="font-semibold text-white break-all">{user?.email || 'N/A'}</dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <Award size={13} />
                    <span>Rôle</span>
                  </dt>
                  <dd className="font-semibold text-white capitalize">{user?.role || 'N/A'}</dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <Phone size={13} />
                    <span>Téléphone</span>
                  </dt>
                  <dd className="font-semibold text-white font-mono tabular-nums">
                    {user?.phone_number || 'Non renseigné'}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <Globe size={13} />
                    <span>Pays</span>
                  </dt>
                  <dd className="font-semibold text-white">
                    {formatCountryDisplay(user?.country, user?.country_code)}
                  </dd>
                </div>

                {!isChangingPassword && (
                  <div className="md:col-span-2 pt-3 border-t border-[#1e293b]">
                    <button
                      type="button"
                      onClick={() => setIsChangingPassword(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#7c3aed]/15 hover:bg-[#7c3aed] text-[#c4b5fd] hover:text-white rounded-lg font-semibold text-xs transition-colors border border-[#7c3aed]/30"
                    >
                      <Lock size={13} />
                      <span>Modifier le mot de passe</span>
                    </button>
                  </div>
                )}
              </dl>
            )}
          </div>

          {isChangingPassword && (
            <div className="bg-[#0f1524] border border-[#1e293b] p-6 rounded-xl">
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-[#1e293b]">
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Lock className="text-[#a78bfa]" size={17} />
                  <span>Changer le mot de passe</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsChangingPassword(false)}
                  aria-label="Fermer le formulaire de mot de passe"
                  className="p-1.5 text-[#94a3b8] hover:text-white hover:bg-[#1e293b] rounded-lg transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="admin-old-pwd" className="text-xs font-medium text-[#cbd5e1]">
                    Mot de passe actuel
                  </label>
                  <input
                    id="admin-old-pwd"
                    type="password"
                    value={passwordForm.old_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, old_password: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="admin-new-pwd" className="text-xs font-medium text-[#cbd5e1]">
                      Nouveau mot de passe
                    </label>
                    <input
                      id="admin-new-pwd"
                      type="password"
                      value={passwordForm.new_password}
                      onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                      className={inputClass}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="admin-confirm-pwd" className="text-xs font-medium text-[#cbd5e1]">
                      Confirmer le nouveau mot de passe
                    </label>
                    <input
                      id="admin-confirm-pwd"
                      type="password"
                      value={passwordForm.new_password_confirm}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, new_password_confirm: e.target.value })
                      }
                      className={inputClass}
                      required
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsChangingPassword(false)}
                    disabled={isLoading}
                    className="px-4 py-2 bg-[#080b14] border border-[#1e293b] text-[#cbd5e1] rounded-lg font-semibold text-xs inline-flex items-center gap-1.5"
                  >
                    <X size={14} />
                    <span>Annuler</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-4 py-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-lg font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{isLoading ? 'Changement...' : 'Mettre à jour'}</span>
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
