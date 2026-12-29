import { api } from "./api";

export const getAllLabels = async (page = 0, size = 100) => {
  const res = await api.get(`/api/labels`, { params: { page, size } });
  return res.data.content;
};

export const getActiveLabels = async () => {
  const res = await api.get(`/api/labels/active`);
  return res.data;
};

export const createLabel = async (labelData) => {
  const res = await api.post("/api/labels", labelData);
  return res.data;
};

export const updateLabel = async (id, labelData) => {
  const res = await api.put(`/api/labels/${id}`, labelData);
  return res.data;
};

export const deactivateLabel = async (id) => {
  const res = await api.patch(`/api/labels/${id}/deactivate`);
  return res.data;
};

export const activateLabel = async (id) => {
  const res = await api.patch(`/api/labels/${id}/activate`);
  return res.data;
};

export const searchLabels = async (name) => {
  const res = await api.get(`/api/labels/filter`, { params: { name, size: 100 } });
  return res.data.content;
};

export const labelService = {
  getAllLabels,
  createLabel,
  updateLabel,
  deactivateLabel,
  searchLabels,
  activateLabel,
  getActiveLabels
};
