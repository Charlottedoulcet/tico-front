import { api } from "./api";

export const getMessagesByTicketId = async (ticketId, page = 0, size = 20) => {
  const res = await api.get(`/api/tickets/${ticketId}/messages`, { params: { page, size } });
  return res.data?.content ?? res.data ?? [];
};

export const createMessage = async (ticketId, messageData) => {
  const res = await api.post(`/api/tickets/${ticketId}/messages`, messageData);
  return res.data;
};

export const ticketMessageService = {
  getMessagesByTicketId,
  createMessage,
};
