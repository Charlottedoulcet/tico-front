import { api } from "./api";

export const getAllUsers = async (page = 0, size = 50) => {
  const res = await api.get(`/api/users`, { params: { page, size } });
  return res.data.content;
};

export const getAllAdmins = async () => {
  const res = await api.get("/api/users/admins");
  return res.data.content;
};

export const createUser = async (formData) => {
  const res = await api.post(`/api/users`, formData);
  return res.data;
};

export const updateUser = async (userId, formData) => {
  const res = await api.put(`/api/users/${userId}`, formData);
  return res.data;
};

export const toggleUserActive = async (userId) => {
  const res = await api.patch(`/api/users/${userId}/active`);
  return res.data;
};

export const deactivateUser = async (userId, reassignEmail) => {
  const res = await api.patch(`/api/users/${userId}/active`, null, { params: { reassignEmail } });
  return res.data;
};

export const userService = {
  getAllUsers,
  createUser,
  getAllAdmins,
  updateUser,
  toggleUserActive,
  deactivateUser,
};
