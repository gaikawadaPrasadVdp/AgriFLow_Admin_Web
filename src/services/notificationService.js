import { apiClient } from '../lib/api/client';
import { API_ENDPOINTS } from '../lib/api/config';

export const notificationService = {
  async getNotifications() {
    const res = await apiClient.get(API_ENDPOINTS.NOTIFICATIONS.LIST, { page_size: 50 });
    return Array.isArray(res) ? res : res?.data || [];
  },

  async markSingleRead(userIdOrNotificationId, notificationId) {
    const id = notificationId || userIdOrNotificationId;
    return await apiClient.patch(API_ENDPOINTS.NOTIFICATIONS.MARK_READ(id));
  },

  async markAllRead() {
    return await apiClient.patch(API_ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ);
  }
};

export default notificationService;
