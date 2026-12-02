import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Mail,
  Shield,
  Phone,
  Globe,
  Edit,
  Save,
  X,
  Lock,
  CheckCircle2,
  AlertCircle,
  Camera,
  Loader2,
  Trophy,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { authService, studentService } from '../../api/services';
import { BadgeItem } from '../../api/types';
import { UserAvatar } from '../../components/UserAvatar';
import { BadgeIcon } from '../../components/BadgeIcon';
import { CountrySelect } from '../../components/CountrySelect';
import { AnimatedBubbles } from '../../components/AnimatedBubbles';
import { formatCountryDisplay } from '../../utils/countries';
import { cn } from '../../lib/utils';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;

export const Profile: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [points, setPoints] = useState<number>(user?.points ?? 0);
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    if (typeof user?.points === 'number') {
      setPoints(user.points);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([authService.getCurrentUser(), studentService.getBadges()]).then(
      ([userRes, badgesRes]) => {
        if (!active) return;
        if (userRes.status === 'fulfilled' && userRes.value) {
          updateUser(userRes.value);
          localStorage.setItem('user', JSON.stringify(userRes.value));
        }
        if (badgesRes.status === 'fulfilled' && badgesRes.value) {
          setBadges(Array.isArray(badgesRes.value.badges) ? badgesRes.value.badges : []);
          if (typeof badgesRes.value.points === 'number') {
            setPoints(badgesRes.value.points);
          }
        }
      },
    );
    return () => {
      active = false;
    };
  }, [updateUser]);

  const fullName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : 'Étudiant IT HUB';
  const initials = `${user?.first_name?.charAt(0) || ''}${user?.last_name?.charAt(0) || ''}`.toUpperCase() || 'IT';
  const joinedDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })
    : 'Non renseignée';

  const handlePhotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');
    setSuccess('');

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError('Format non supporté. Utilisez une image PNG, JPG ou WEBP.');
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError('La photo ne doit pas dépasser 2 Mo.');
      return;
    }

    setIsUploadingPhoto(true);
    try {
      const updatedUser = await authService.uploadProfileImage(file);
      updateUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setSuccess('Votre photo de profil a été mise à jour.');
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'envoi de la photo");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleCancelEdit = () => {
    setProfileForm({
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      phone_number: user?.phone_number || '',
      country: user?.country || '',
      country_code: user?.country_code || '',
    });
    setError('');
    setIsEditing(false);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        ...profileForm,
        country_confirmed: profileForm.country.trim() ? true : undefined,
      };
      const updatedUser = await authService.updateProfile(payload);
      updateUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setSuccess('Vos informations personnelles ont bien été mises à jour.');
      setIsEditing(false);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la mise à jour du profil');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (passwordForm.new_password.length < 8) {
      setError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (passwordForm.new_password !== passwordForm.new_password_confirm) {
      setError('Les nouveaux mots de passe ne correspondent pas.');
      return;
    }

    setIsLoading(true);
    try {
      await authService.changePassword(passwordForm);
      setSuccess('Mot de passe modifié avec succès.');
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
    'w-full px-3.5 py-2.5 bg-[#0b1222] border border-[#334155] rounded-xl text-sm text-[#f8fafc] placeholder-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/60 focus:border-[#2563eb]';

  return (
    <div className="space-y-8">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1d4ed8]/30 via-[#172554]/60 to-[#0b1222] border border-[#3b82f6]/35 p-6 sm:p-8 shadow-xl shadow-[#020617]/35">
        <AnimatedBubbles variant="hero" accent="blue" />
        <div className="relative space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#93c5fd]">
            <Sparkles size={14} className="text-[#38bdf8]" />
            <span>Identité & Préférences</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#f8fafc]">Mon profil</h1>
          <p className="text-sm sm:text-base text-[#cbd5e1]">
            Consultez vos coordonnées utilisées sur vos certificats et sécurisez votre compte.
          </p>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-center gap-2.5 bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-center gap-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 space-y-6">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/80 rounded-2xl p-6 flex flex-col items-center text-center shadow-lg shadow-[#020617]/30">
            <AnimatedBubbles variant="card" accent="blue" />

            <div className="relative flex flex-col items-center w-full">
              <UserAvatar
                profileImageUrl={user?.profile_image_url}
                profileImage={user?.profile_image}
                name={fullName}
                initials={initials}
                className="w-24 h-24 rounded-2xl object-cover border border-[#3b82f6]/40 shadow-md"
                fallbackClassName="w-24 h-24 rounded-2xl bg-[#2563eb] flex items-center justify-center font-bold text-white text-2xl shadow-md"
              />

              <input
                ref={fileInputRef}
                id="profile-photo-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoChange}
                className="sr-only"
              />

              <button
                type="button"
                disabled={isUploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0b1222]/90 hover:bg-[#334155]/60 border border-[#334155] text-xs font-semibold text-[#f8fafc] transition-colors disabled:opacity-50"
              >
                {isUploadingPhoto ? (
                  <Loader2 size={13} className="animate-spin text-[#2563eb]" />
                ) : (
                  <Camera size={13} className="text-[#38bdf8]" />
                )}
                <span>{isUploadingPhoto ? 'Envoi...' : 'Changer la photo'}</span>
              </button>

              <h2 className="text-lg font-bold text-[#f8fafc] mt-4">{fullName}</h2>
              <p className="text-xs text-[#94a3b8] mt-0.5 break-all">{user?.email || 'Adresse non renseignée'}</p>

              <dl className="w-full mt-6 pt-5 border-t border-[#334155]/60 space-y-3 text-xs text-left">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#94a3b8]">Points cumulés</dt>
                  <dd className="font-mono font-bold text-[#38bdf8] tabular-nums">{points} pts</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#94a3b8]">Badges débloqués</dt>
                  <dd className="font-mono font-bold text-[#f8fafc] tabular-nums">
                    {badges.filter((b) => b.unlocked).length} / {badges.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#94a3b8]">Statut du compte</dt>
                  <dd className="font-medium text-[#f8fafc] capitalize">
                    {user?.role === 'student' ? 'Étudiant' : user?.role || 'Étudiant'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#94a3b8]">Membre depuis</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#f8fafc]">{joinedDate}</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/80 rounded-2xl p-5 space-y-4">
            <AnimatedBubbles variant="subtle" accent="cyan" />
            <div className="relative flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#f8fafc] flex items-center gap-2">
                <Trophy size={15} className="text-[#38bdf8]" />
                <span>Mes badges</span>
              </h3>
              <Link
                to="/app/community"
                className="text-xs font-semibold text-[#60a5fa] hover:text-[#93c5fd] inline-flex items-center gap-1"
              >
                <span>Classement</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>

            {badges.length === 0 ? (
              <p className="relative text-xs text-[#94a3b8]">Complétez des quiz pour débloquer vos premiers badges.</p>
            ) : (
              <div className="relative grid grid-cols-2 gap-2.5">
                {badges.slice(0, 6).map((b) => (
                  <div
                    key={b.id}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-colors',
                      b.unlocked
                        ? 'bg-[#0b1222]/90 border-[#2563eb]/45'
                        : 'bg-[#0b1222]/45 border-[#334155]/50 opacity-55',
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${b.color}22`, color: b.color }}
                      >
                        <BadgeIcon icon={b.icon} size={14} />
                      </div>
                      <span className="text-xs font-bold text-[#f8fafc] truncate">{b.name}</span>
                    </div>
                    <p className="text-[10px] text-[#94a3b8] mt-1.5 flex items-center gap-1">
                      <Sparkles size={10} className="text-[#60a5fa]" />
                      <span>{b.unlocked ? 'Débloqué' : `${b.progress_percentage ?? 0}%`}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Account Details & Security */}
        <div className="lg:col-span-8 space-y-6">
          <section
            aria-labelledby="account-info-heading"
            className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/80 rounded-2xl p-6 sm:p-7"
          >
            <AnimatedBubbles variant="subtle" accent="blue" />
            <div className="relative flex items-center justify-between gap-4 pb-5 border-b border-[#334155]/60">
              <div className="flex items-center gap-2.5">
                <Shield size={18} className="text-[#38bdf8]" />
                <h2 id="account-info-heading" className="text-base sm:text-lg font-bold text-[#f8fafc]">
                  Informations personnelles
                </h2>
              </div>

              {!isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccess('');
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b1222] hover:bg-[#334155]/50 border border-[#334155] text-xs font-semibold text-[#f8fafc] transition-colors whitespace-nowrap shrink-0"
                >
                  <Edit size={13} className="text-[#38bdf8]" />
                  <span>Modifier</span>
                </button>
              )}
            </div>

            {isEditing ? (
              <form onSubmit={handleProfileSubmit} className="relative grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5">
                <div className="space-y-1.5">
                  <label htmlFor="profile-first-name" className="block text-xs font-medium text-[#94a3b8]">
                    Prénom
                  </label>
                  <input
                    id="profile-first-name"
                    type="text"
                    value={profileForm.first_name}
                    onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-last-name" className="block text-xs font-medium text-[#94a3b8]">
                    Nom
                  </label>
                  <input
                    id="profile-last-name"
                    type="text"
                    value={profileForm.last_name}
                    onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-phone" className="block text-xs font-medium text-[#94a3b8]">
                    Téléphone
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    value={profileForm.phone_number}
                    onChange={(e) => setProfileForm({ ...profileForm, phone_number: e.target.value })}
                    placeholder="+228 ..."
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-country" className="block text-xs font-medium text-[#94a3b8]">
                    Pays
                  </label>
                  <CountrySelect
                    id="profile-country"
                    value={profileForm.country}
                    countryCode={profileForm.country_code}
                    onChange={(name, code) =>
                      setProfileForm({ ...profileForm, country: name, country_code: code })
                    }
                    required
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0b1222] hover:bg-[#334155]/60 border border-[#334155] text-[#f8fafc] text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
                  >
                    <X size={14} />
                    <span>Annuler</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{isLoading ? 'Enregistrement...' : 'Enregistrer'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <dl className="relative grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 pt-5">
                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <User size={13} />
                    <span>Prénom</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#f8fafc]">{user?.first_name || '—'}</dd>
                </div>

                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <User size={13} />
                    <span>Nom</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#f8fafc]">{user?.last_name || '—'}</dd>
                </div>

                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <Mail size={13} />
                    <span>Adresse e-mail</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#f8fafc] break-all">{user?.email || '—'}</dd>
                </div>

                <div className="space-y-1">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <Phone size={13} />
                    <span>Téléphone</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#f8fafc] font-mono tabular-nums">
                    {user?.phone_number || 'Non renseigné'}
                  </dd>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <dt className="text-xs text-[#94a3b8] flex items-center gap-1.5">
                    <Globe size={13} />
                    <span>Pays</span>
                  </dt>
                  <dd className="text-sm font-semibold text-[#f8fafc]">
                    {formatCountryDisplay(user?.country, user?.country_code)}
                  </dd>
                </div>
              </dl>
            )}
          </section>

          {/* Security / Password Section */}
          <section
            aria-labelledby="security-heading"
            className="relative overflow-hidden bg-gradient-to-br from-[#1e293b]/95 via-[#152036]/95 to-[#0b1222] border border-[#334155]/80 rounded-2xl p-6 sm:p-7"
          >
            <div className="relative flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Lock size={18} className="text-[#38bdf8]" />
                <div>
                  <h2 id="security-heading" className="text-base sm:text-lg font-bold text-[#f8fafc]">
                    Sécurité du mot de passe
                  </h2>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    Utilisez un mot de passe unique d’au moins 8 caractères.
                  </p>
                </div>
              </div>

              {!isChangingPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccess('');
                    setIsChangingPassword(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b1222] hover:bg-[#334155]/50 border border-[#334155] text-xs font-semibold text-[#f8fafc] transition-colors whitespace-nowrap shrink-0"
                >
                  <Lock size={13} className="text-[#38bdf8]" />
                  <span>Changer</span>
                </button>
              )}
            </div>

            {isChangingPassword && (
              <form onSubmit={handlePasswordSubmit} className="relative space-y-4 mt-5 pt-5 border-t border-[#334155]/60">
                <div className="space-y-1.5">
                  <label htmlFor="old-password" className="block text-xs font-medium text-[#94a3b8]">
                    Mot de passe actuel
                  </label>
                  <input
                    id="old-password"
                    type="password"
                    value={passwordForm.old_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, old_password: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="new-password" className="block text-xs font-medium text-[#94a3b8]">
                      Nouveau mot de passe
                    </label>
                    <input
                      id="new-password"
                      type="password"
                      value={passwordForm.new_password}
                      onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                      className={inputClass}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="confirm-password" className="block text-xs font-medium text-[#94a3b8]">
                      Confirmer le mot de passe
                    </label>
                    <input
                      id="confirm-password"
                      type="password"
                      value={passwordForm.new_password_confirm}
                      onChange={(e) => setPasswordForm({ ...passwordForm, new_password_confirm: e.target.value })}
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsChangingPassword(false)}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0b1222] hover:bg-[#334155]/60 border border-[#334155] text-[#f8fafc] text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
                  >
                    <X size={14} />
                    <span>Annuler</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{isLoading ? 'Mise à jour...' : 'Mettre à jour'}</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
