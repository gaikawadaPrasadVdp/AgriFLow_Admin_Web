import { apiClient, clearLegacyAuthStorage } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

export const authService = {
  // ─── LOGIN AUTHENTICATION (HttpOnly Cookie Session) ───────────
  async login(identifier, password) {
    const cleanPhone = (identifier || '').trim();
    const data = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, {
      phone: cleanPhone,
      password,
    });

    const { user } = data;

    // Enforce Admin & Manager portal access
    const allowedRoles = ['manager', 'super_admin'];
    if (!allowedRoles.includes(user?.role)) {
      try {
        await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
      } catch {
        // Ignore logout cleanup failure on denied role
      }
      clearLegacyAuthStorage();
      throw new Error('Access denied. Only Admins and Managers can sign in to this portal.');
    }

    if (user.status && user.status !== 'active') {
      try {
        await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
      } catch {
        // Ignore logout cleanup failure on inactive account
      }
      clearLegacyAuthStorage();
      throw new Error(`Account status is ${user.status}. Awaiting admin approval.`);
    }

    clearLegacyAuthStorage();
    const requirePasswordChange = user.first_login === true;

    return {
      user,
      profile: user,
      requirePasswordChange,
    };
  },

  // ─── FORGOT PASSWORD & RECOVERY ──────────────────────────────
  async sendPasswordResetOtp(identifier) {
    const cleanPhone = (identifier || '').trim();
    return await apiClient.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD_SEND_OTP, {
      phone: cleanPhone,
    });
  },

  async resetPasswordWithOtp(identifier, otp, newPassword) {
    const cleanPhone = (identifier || '').trim();
    return await apiClient.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD_RESET, {
      phone: cleanPhone,
      code: (otp || '').trim(),
      new_password: newPassword,
    });
  },

  async resetPassword(emailOrPhone) {
    return await this.sendPasswordResetOtp(emailOrPhone);
  },

  // ─── LIFECYCLE METHODS ────────────────────────────────────────
  async logout() {
    try {
      await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
    } catch (err) {
      console.warn('Logout API notification error:', err);
    } finally {
      clearLegacyAuthStorage();
    }
  },

  async getCurrentUser() {
    try {
      const user = await apiClient.get(API_ENDPOINTS.USERS.ME);
      return user || null;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        clearLegacyAuthStorage();
      }
      return null;
    }
  },

  async changePassword(arg1, arg2, arg3) {
    const oldPassword = arg3 !== undefined ? arg2 : arg1;
    const newPassword = arg3 !== undefined ? arg3 : arg2;
    return await apiClient.post(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
      current_password: oldPassword,
      new_password: newPassword,
    });
  },

  async updateProfile(_userId, name, email) {
    const updatedUser = await apiClient.patch(API_ENDPOINTS.USERS.ME, {
      name,
      email,
    });

    return { message: 'Profile updated successfully', user: updatedUser };
  },
};

export default authService;
