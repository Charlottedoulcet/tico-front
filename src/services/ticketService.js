import { api } from "./api";

export const createTicket = async (ticketData) => {
  const res = await api.post(`/api/tickets`, ticketData);
  return res.data;
};

export const getMyTickets = async (page = 0, size = 50) => {
  const res = await api.get(`/api/tickets/my-tickets`, { params: { page, size } });
  return res.data.content;
};

export const getAssignedTickets = async (page = 0, size = 50) => {
  const res = await api.get(`/api/tickets/assigned`, { params: { page, size } });
  return res.data.content;
};

export const getAllTickets = async (page = 0, size = 50) => {
  const res = await api.get(`/api/tickets`, { params: { page, size } });
  return res.data.content;
};

export const closeTicket = async (ticketId, closingMessage = "") => {
  const res = await api.patch(`/api/tickets/${ticketId}/close`, { closingMessage });
  return res.data;
};

export const reopenTicket = async (ticketId) => {
  const res = await api.patch(`/api/tickets/${ticketId}/reopen`);
  return res.data;
};

export const changeStatus = async (ticketId, status) => {
  const res = await api.patch(`/api/tickets/${ticketId}/status`, { status });
  return res.data;
};

export const changePriority = async (ticketId, priority) => {
  const res = await api.patch(`/api/tickets/${ticketId}/priority`, { priority });
  return res.data;
};

export const assignAdmin = async (ticketId, adminId) => {
  const res = await api.patch(`/api/tickets/${ticketId}/assign-admin`, { adminId });
  return res.data;
};

//se tendrá que eliminar por s
export const assignLabel = async (ticketId, labelId) => {
  const res = await api.post(`/api/tickets/${ticketId}/labels/${labelId}`);
  return res.data;
};

export const removeLabel = async (ticketId, labelId) => {
  const res = await api.delete(`/api/tickets/${ticketId}/labels/${labelId}`);
  return res.data;
};

export const getTicketById = async (ticketId) => {
  const response = await api.get(`/api/tickets/${ticketId}/detail`);
  return response.data;
};

export const assignLabels = async (ticketId, labelIds) => {
  const responses = await Promise.all(
    labelIds.map(id => api.post(`/api/tickets/${ticketId}/labels/${id}`))
  );
  return responses.map(res => res.data);
};

export const ticketService = {
  createTicket,
  getMyTickets,
  getAllTickets,
  getAssignedTickets,
  closeTicket,
  changePriority,
  assignAdmin,
  assignLabels,
  removeLabel,
  getTicketById,
  reopenTicket,
  changeStatus
};
