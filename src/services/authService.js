import { apiClient, setAuthTokens, removeAuthToken } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

export const authService = {
  // ─── LOGIN AUTHENTICATION ─────────────────────────────────────
  async login(identifier, password, remember = false) {
    const cleanPhone = (identifier || '').trim();
    const data = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, {
      phone: cleanPhone,
      password
    });

    const { access_token, refresh_token, user } = data;

    // Enforce Admin & Manager portal access
    const allowedRoles = ['manager', 'admin', 'super_admin'];
    if (!allowedRoles.includes(user.role)) {
      removeAuthToken();
      throw new Error('Access denied. Only Admins and Managers can sign in to this portal.');
    }

    if (user.status && user.status !== 'active') {
      removeAuthToken();
      throw new Error(`Account status is ${user.status}. Awaiting admin approval.`);
    }

    const requirePasswordChange = user.first_login === true;
    const userJson = JSON.stringify(user);
    setAuthTokens(access_token, refresh_token, remember && !requirePasswordChange);
    sessionStorage.setItem('agro_user', userJson);
    if (remember && !requirePasswordChange) {
      localStorage.setItem('agro_user', userJson);
    } else {
      localStorage.removeItem('agro_token');
      localStorage.removeItem('agro_refresh_token');
      localStorage.removeItem('agro_user');
    }

    return {
      token: access_token,
      user,
      profile: user,
      requirePasswordChange
    };
  },

  // ─── FORGOT PASSWORD & RECOVERY ──────────────────────────────
  async sendPasswordResetOtp(identifier) {
    const cleanPhone = (identifier || '').trim();
    return await apiClient.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD_SEND_OTP, {
      phone: cleanPhone
    });
  },

  async resetPasswordWithOtp(identifier, otp, newPassword) {
    const cleanPhone = (identifier || '').trim();
    return await apiClient.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD_RESET, {
      phone: cleanPhone,
      code: (otp || '').trim(),
      new_password: newPassword
    });
  },

  async resetPassword(emailOrPhone) {
    return await this.sendPasswordResetOtp(emailOrPhone);
  },

  // ─── COMPATIBILITY & LIFECYCLE METHODS ────────────────────────
  async logout() {
    try {
      await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
    } catch (err) {
      console.warn('Logout API notification error:', err);
    } finally {
      removeAuthToken();
      sessionStorage.removeItem('agro_user');
      localStorage.removeItem('agro_user');
    }
  },

  async getCurrentUser() {
    try {
      const user = await apiClient.get(API_ENDPOINTS.USERS.ME);
      if (user) {
        const userJson = JSON.stringify(user);
        sessionStorage.setItem('agro_user', userJson);
        if (localStorage.getItem('agro_token')) {
          localStorage.setItem('agro_user', userJson);
        }
      }
      return user;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        removeAuthToken();
        sessionStorage.removeItem('agro_user');
        localStorage.removeItem('agro_user');
      }
      return null;
    }
  },

  async getSession() {
    const token = typeof window !== 'undefined' ? (sessionStorage.getItem('agro_token') || localStorage.getItem('agro_token')) : null;
    if (!token) return null;
    return { access_token: token };
  },

  async changePassword(arg1, arg2, arg3) {
    const oldPassword = arg3 !== undefined ? arg2 : arg1;
    const newPassword = arg3 !== undefined ? arg3 : arg2;
    return await apiClient.post(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
      current_password: oldPassword,
      new_password: newPassword
    });
  },

  async updateProfile(userId, name, email) {
    const updatedUser = await apiClient.patch(API_ENDPOINTS.USERS.ME, {
      name,
      email
    });

    if (updatedUser) {
      sessionStorage.setItem('agro_user', JSON.stringify(updatedUser));
    }

    return { message: 'Profile updated successfully', user: updatedUser };
  }
};

export default authService;
