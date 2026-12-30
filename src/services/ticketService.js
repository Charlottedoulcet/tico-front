import { api } from "./api";

export const createTicket = async (ticketData) => {
  const res = await api.post(`/api/tickets`, ticketData);
  return res.data;
};

// Sends only the filters that have a value and resolves to the whole page ({ content, totalElements, ... }).
const getTicketPage = async (path, { page = 0, size = 50, ...filters } = {}) => {
  const params = Object.fromEntries(
    Object.entries({ page, size, ...filters }).filter(([, value]) => value !== undefined && value !== null && value !== "")
  );
  const res = await api.get(path, { params });
  return res.data;
};

export const getMyTickets = (params) => getTicketPage(`/api/tickets/my-tickets`, params);

export const getAssignedTickets = (params) => getTicketPage(`/api/tickets/assigned`, params);

export const getAllTickets = (params) => getTicketPage(`/api/tickets`, params);

export const closeTicket = async (ticketId, closingMessage = "", version) => {
  const res = await api.patch(`/api/tickets/${ticketId}/close`, { closingMessage, version });
  return res.data;
};

export const reopenTicket = async (ticketId, version) => {
  const res = await api.patch(`/api/tickets/${ticketId}/reopen`, null, { params: { version } });
  return res.data;
};

export const changePriority = async (ticketId, priority, version) => {
  const res = await api.patch(`/api/tickets/${ticketId}/priority`, { priority, version });
  return res.data;
};

export const assignAdmin = async (ticketId, adminId, version) => {
  const res = await api.patch(`/api/tickets/${ticketId}/assign-admin`, { adminId, version });
  return res.data;
};

export const removeLabel = async (ticketId, labelId, version) => {
  const res = await api.delete(`/api/tickets/${ticketId}/labels/${labelId}`, { params: { version } });
  return res.data;
};

export const getTicketById = async (ticketId) => {
  const response = await api.get(`/api/tickets/${ticketId}/detail`);
  return response.data;
};

export const assignLabels = async (ticketId, labelIds, version) => {
  const responses = [];
  let currentVersion = version;
  for (const id of labelIds) {
    const res = await api.post(`/api/tickets/${ticketId}/labels/${id}`, null, { params: { version: currentVersion } });
    responses.push(res.data);
    currentVersion = res.data?.version;
  }
  return responses;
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
};
