import axios from 'axios';
import api from './client';
import { API_BASE_URL } from './config';

// --- get user token ---


// --- Authentication Service ---
export const authService = {
  login: async (email: string, password: string) => {
    try {
      const response = await api.post('/auth/login/', { email, password });
      console.log(response)
      const email_verified=response?.data?.email_verified;
      const is_active= response.data.is_active
      const redirect_to= response.data.redirect_to
      if (!email_verified && redirect_to) {
        return{email_verified:email_verified,redirect_to:redirect_to};
      }else{
        const { user, access, refresh } = response.data;
      
      // Store tokens in localStorage
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      localStorage.setItem('user', JSON.stringify(user));
      
      return { user, token: access };
      }
      
    } catch (error: any) {
      console.log('error: ',error)
      throw new Error(error.response?.data?.error || 'Identifiants invalides');
    }
  },
  
  register: async (data: {
    email: string;
    first_name: string;
    last_name: string;
    password: string;
    password_confirm: string;
    phone_number?: string;
    country?: string;
    country_code?: string;
  }) => {
    try {
      const response = await api.post('/auth/register/', data);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de l\'inscription');
    }
  },

  verifyEmail: async (email: string, code: string) => {
    try {
      const response = await api.post('/auth/verify-email/', { email, code });
      const { user, access, refresh } = response.data;
      
      // Store tokens in localStorage
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      localStorage.setItem('user', JSON.stringify(user));
      
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Code de vérification incorrect');
    }
  },

  forgotPassword: async (email: string) => {
    try {
      const response = await api.post('/auth/forgot-password/', { email });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de l\'envoi de l\'email');
    }
  },

  resetPassword: async (email: string, code: string, newPassword: string) => {
    try {
      const response = await api.post('/auth/reset-password/', { 
        email, 
        code, 
        new_password: newPassword 
      });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la réinitialisation du mot de passe');
    }
  },
  
  logout: () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
  },
  
  getCurrentUser: async () => {
    try {
      const response = await api.get('/auth/me/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération du profil');
    }
  },

  updateProfile: async (data: {
    first_name?: string;
    last_name?: string;
    phone_number?: string;
    country?: string;
    country_code?: string;
    country_confirmed?: boolean;
  }) => {
    try {
      const response = await api.patch('/auth/me/', data);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la mise à jour du profil');
    }
  },

  uploadProfileImage: async (file: File) => {
    try {
      const formData = new FormData();
      formData.append('profile_image', file);
      const response = await api.patch('/auth/me/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    } catch (error: any) {
      const detail = error.response?.data?.profile_image?.[0] || error.response?.data?.error;
      throw new Error(detail || "Erreur lors de l'envoi de la photo de profil");
    }
  },

  changePassword: async (data: {
    old_password: string;
    new_password: string;
    new_password_confirm: string;
  }) => {
    try {
      const response = await api.post('/auth/change-password/', data);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du changement de mot de passe');
    }
  },
  
  refreshToken: async () => {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) throw new Error('No refresh token');
    
    try {
      const response = await api.post('/auth/token/refresh/', { refresh: refreshToken });
      const { access } = response.data;
      localStorage.setItem('access_token', access);
      return access;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du rafraîchissement du token');
    }
  }
};

// --- Quiz Service ---
export const quizService = {
  getQuizzes: async () => {
    try {
      const response = await api.get('/quizzes/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération des quiz');
    }
  },
  
  getQuizById: async (id: string) => {
    try {
      const response = await api.get(`/quizzes/${id}/`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Quiz non trouvé');
    }
  },
  
  submitQuiz: async (quizId: string, answers: Record<string, string>) => {
    try {
      const response = await api.post(`/quizzes/${quizId}/attempt/`, { answers });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la soumission du quiz');
    }
  },

  saveSessionProgress: async (quizId: string, answers: Record<string, string>) => {
    try {
      const response = await api.patch(`/quizzes/${quizId}/session/`, { answers });
      return response.data;
    } catch {
      return null;
    }
  },
  
  // Admin only
  createQuiz: async (quiz: any) => {
    try {
      const response = await api.post('/admin/quizzes/create/', quiz);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la création du quiz');
    }
  },
  
  updateQuiz: async (id: string, quiz: any) => {
    try {
      const response = await api.put(`/admin/quizzes/${id}/`, quiz);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la mise à jour du quiz');
    }
  },
  
  deleteQuiz: async (id: string) => {
    try {
      await api.delete(`/admin/quizzes/${id}/`);
      return { success: true };
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la suppression du quiz');
    }
  },
  
  getAdminQuizzes: async () => {
    try {
      const response = await api.get('/admin/quizzes/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération des quiz');
    }
  },

  getAdminQuizById: async (quizId: string) => {
    try {
      const response = await api.get(`/admin/quizzes/${quizId}/`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération du quiz');
    }
  },

  toggleQuizActive: async (quizId: string) => {
    try {
      const response = await api.patch(`/admin/quizzes/${quizId}/toggle/`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du changement de statut du quiz');
    }
  },

  duplicateQuiz: async (quizId: string) => {
    try {
      const response = await api.post(`/admin/quizzes/${quizId}/duplicate/`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la duplication du quiz');
    }
  },

  getAdminQuizResults: async (quizId: string) => {
    try {
      const response = await api.get(`/admin/quizzes/${quizId}/results/`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération des résultats du quiz');
    }
  }
};

// --- Admin Service ---
export const adminService = {
  getStats: async () => {
    try {
      const response = await api.get('/admin/stats/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération des statistiques');
    }
  },
  
  getRecentActivity: async (page: number = 1, pageSize: number = 10, type: string = 'all') => {
    try {
      const params: Record<string, string | number> = { page, page_size: pageSize };
      if (type && type !== 'all') {
        params.type = type;
      }
      const response = await api.get('/admin/recent-activity/', { params });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération de l\'activité récente');
    }
  },
  
  getUsers: async (
    page: number = 1,
    pageSize: number = 10,
    filters?: { role?: string; certified?: string; search?: string }
  ) => {
    try {
      const params: Record<string, string | number> = { page, page_size: pageSize };
      if (filters?.role && filters.role !== 'all') params.role = filters.role;
      if (filters?.certified && filters.certified !== 'all') params.certified = filters.certified;
      if (filters?.search?.trim()) params.search = filters.search.trim();
      const response = await api.get('/admin/users/', { params });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération des utilisateurs');
    }
  },
  
  createUser: async (userData: any) => {
    try {
      const response = await api.post('/admin/users/create/', userData);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la création de l\'utilisateur');
    }
  },
  
  updateUser: async (userId: string, userData: any) => {
    try {
      const response = await api.patch(`/admin/users/${userId}/`, userData);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la mise à jour de l\'utilisateur');
    }
  },
  
  deleteUser: async (userId: string) => {
    try {
      await api.delete(`/admin/users/${userId}/delete/`);
      return { success: true };
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la suppression de l\'utilisateur');
    }
  },

  getSecurityData: async () => {
    try {
      const response = await api.get('/admin/security/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération des données de sécurité');
    }
  },

  revokeDevice: async (deviceId: string) => {
    try {
      const response = await api.post(`/admin/security/devices/${deviceId}/revoke/`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la révocation de l\'appareil');
    }
  },

  getSettings: async () => {
    try {
      const response = await api.get('/admin/settings/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du chargement des paramètres');
    }
  },

  updateSettings: async (settingsData: any) => {
    try {
      const response = await api.patch('/admin/settings/', settingsData);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de l\'enregistrement des paramètres');
    }
  },

  getBadges: async () => {
    try {
      const response = await api.get('/admin/badges/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du chargement des badges');
    }
  },

  createBadge: async (badgeData: any) => {
    try {
      const response = await api.post('/admin/badges/', badgeData);
      return response.data;
    } catch (error: any) {
      const data = error.response?.data;
      const firstErr = data?.name?.[0] || data?.error || data?.detail;
      throw new Error(firstErr || 'Erreur lors de la création du badge');
    }
  },

  updateBadge: async (badgeId: string, badgeData: any) => {
    try {
      const response = await api.patch(`/admin/badges/${badgeId}/`, badgeData);
      return response.data;
    } catch (error: any) {
      const data = error.response?.data;
      const firstErr = data?.name?.[0] || data?.error || data?.detail;
      throw new Error(firstErr || 'Erreur lors de la mise à jour du badge');
    }
  },

  deleteBadge: async (badgeId: string) => {
    try {
      await api.delete(`/admin/badges/${badgeId}/`);
      return { success: true };
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la suppression du badge');
    }
  },

  syncPointsAndBadges: async () => {
    try {
      const response = await api.post('/admin/badges/sync-points/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la synchronisation des points');
    }
  },

  getThemePolls: async () => {
    try {
      const response = await api.get('/admin/theme-polls/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du chargement des sondages');
    }
  },

  createThemePoll: async (pollData: any) => {
    try {
      const response = await api.post('/admin/theme-polls/', pollData);
      return response.data;
    } catch (error: any) {
      const data = error.response?.data;
      const firstErr = data?.options?.[0] || data?.expiration_date?.[0] || data?.error;
      throw new Error(firstErr || 'Erreur lors de la création du sondage');
    }
  },

  updateThemePoll: async (pollId: string, pollData: any) => {
    try {
      const response = await api.patch(`/admin/theme-polls/${pollId}/`, pollData);
      return response.data;
    } catch (error: any) {
      const data = error.response?.data;
      const firstErr = data?.options?.[0] || data?.expiration_date?.[0] || data?.error;
      throw new Error(firstErr || 'Erreur lors de la mise à jour du sondage');
    }
  },

  deleteThemePoll: async (pollId: string) => {
    try {
      await api.delete(`/admin/theme-polls/${pollId}/`);
      return { success: true };
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la suppression du sondage');
    }
  },

  getFeedbackSummary: async (quizId?: string) => {
    try {
      const params = quizId ? { quiz_id: quizId } : undefined;
      const response = await api.get('/admin/feedback/', { params });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du chargement des avis');
    }
  },
};

// --- Student Service ---
export const studentService = {
  getCertifications: async () => {
    try {
      const response = await api.get('/certifications/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération des attestations');
    }
  },
  
  downloadCertificationPNG: async (certificationId: string) => {
    try {
      const response = await api.get(`/certifications/${certificationId}/png/`, {
        responseType: 'blob'
      });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du téléchargement du PNG');
    }
  },
  
  downloadCertificationPDF: async (certificationId: string) => {
    try {
      const response = await api.get(`/certifications/${certificationId}/pdf/`, {
        responseType: 'blob'
      });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du téléchargement du PDF');
    }
  },

  getAttempts: async () => {
    try {
      const response = await api.get('/attempts/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération de l\'historique');
    }
  },

  getAttemptById: async (attemptId: string) => {
    try {
      const response = await api.get(`/attempts/${attemptId}/`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Tentative introuvable');
    }
  },

  getQuizFeedback: async (quizId: string) => {
    try {
      const response = await api.get(`/quizzes/${quizId}/feedback/`);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de la récupération de votre avis');
    }
  },

  submitQuizFeedback: async (quizId: string, payload: { rating: number; comment: string }) => {
    try {
      const response = await api.post(`/quizzes/${quizId}/feedback/`, payload);
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de l\'envoi de votre avis');
    }
  },

  getLeaderboard: async (country?: string) => {
    try {
      const params = country ? { country } : undefined;
      const response = await api.get('/leaderboard/', { params });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du chargement du classement');
    }
  },

  getBadges: async () => {
    try {
      const response = await api.get('/badges/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du chargement des badges');
    }
  },

  getThemePolls: async () => {
    try {
      const response = await api.get('/theme-polls/');
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors du chargement des votes de thèmes');
    }
  },

  voteThemePoll: async (pollId: string, optionId: string) => {
    try {
      const response = await api.post(`/theme-polls/${pollId}/vote/`, { option_id: optionId });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.error || 'Erreur lors de l\'enregistrement de votre vote');
    }
  },

  verifyCertification: async (certificationId: string) => {
    try {
      const cleanId = encodeURIComponent(certificationId.trim());
      const response = await axios.get(`${API_BASE_URL}certifications/verify/${cleanId}/`);
      return response.data;
    } catch (error: any) {
      const apiError = error.response?.data;
      if (apiError && typeof apiError === 'object' && typeof apiError.error === 'string') {
        throw new Error(apiError.error);
      }
      if (!error.response || error.response.status >= 500 || typeof apiError === 'string') {
        throw new Error('Service de vérification temporairement indisponible. Réessayez dans un instant.');
      }
      throw new Error('Attestation introuvable ou invalide');
    }
  },
};
