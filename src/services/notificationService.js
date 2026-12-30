import { api } from "./api";

export const getPaginatedNotifications = async (page = 0, size = 10, signal = null) => {
  const res = await api.get("/api/notifications", { params: { page, size }, signal });
  return res.data;
};

export const markAsRead = async (notifId) => {
  try {
    const res = await api.put(`/api/notifications/${notifId}/read`);
    return res.data;
  } catch (error) {
    // The back answers 404 when the notification was already read: same end state.
    if (error?.response?.status === 404) return null;
    throw error;
  }
};

export const markAllAsRead = async () => {
  const res = await api.put("/api/notifications/read-all");
  return res.data;
};

export const notificationService = {
  getPaginatedNotifications,
  markAsRead,
  markAllAsRead
};
