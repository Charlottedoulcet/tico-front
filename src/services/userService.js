import { api } from "./api";

export const getAllUsers = async (page = 0, size = 50) => {
  const res = await api.get(`/api/users`, { params: { page, size } });
  return res.data.content;
};

export const getAllAdmins = async (size = 50) => {
  const admins = [];
  for (let page = 0; ; page++) {
    const { data } = await api.get("/api/users/admins", { params: { page, size } });
    const content = data.content ?? [];
    admins.push(...content);
    const isLast =
      data.last ??
      (data.totalPages !== undefined ? page + 1 >= data.totalPages : content.length < size);
    if (isLast || content.length === 0) return admins;
  }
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
