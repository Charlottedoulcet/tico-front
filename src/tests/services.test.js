import { describe, it, expect, beforeAll, afterEach, afterAll } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import * as authService from "../services/authService.js";
import * as labelService from "../services/labelService.js";
import * as notificationService from "../services/notificationService.js";
import * as ticketMessageService from "../services/ticketMessageService.js";
import * as ticketService from "../services/ticketService.js";
import * as userService from "../services/userService.js";

const BASE = "http://localhost:8080";
const BODY = { id: 7, marker: "body" };
const page = (content) => ({ content, totalElements: content.length });

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const respond = (method, path, body = BODY, init) =>
  server.use(http[method](`${BASE}${path}`, () => HttpResponse.json(body, init)));

describe("services: cada función resuelve al cuerpo de la respuesta", () => {
  it.each([
    ["authService.activateAccount", "post", "/api/activation/activate", () => authService.activateAccount({ code: "1" })],
    ["authService.resendActivationCode", "post", "/api/activation/resend", () => authService.resendActivationCode("a@b.c")],
    ["authService.requestPasswordReset", "post", "/api/auth/password/request", () => authService.requestPasswordReset("a@b.c")],
    ["authService.confirmPasswordReset", "post", "/api/auth/password/confirm", () => authService.confirmPasswordReset({ code: "1" })],
    ["ticketService.createTicket", "post", "/api/tickets", () => ticketService.createTicket({ title: "t" })],
    ["ticketService.closeTicket", "patch", "/api/tickets/1/close", () => ticketService.closeTicket(1, "fin")],
    ["ticketService.reopenTicket", "patch", "/api/tickets/1/reopen", () => ticketService.reopenTicket(1)],
    ["ticketService.changeStatus", "patch", "/api/tickets/1/status", () => ticketService.changeStatus(1, "OPEN")],
    ["ticketService.changePriority", "patch", "/api/tickets/1/priority", () => ticketService.changePriority(1, "HIGH")],
    ["ticketService.assignAdmin", "patch", "/api/tickets/1/assign-admin", () => ticketService.assignAdmin(1, 2)],
    ["ticketService.assignLabel", "post", "/api/tickets/1/labels/2", () => ticketService.assignLabel(1, 2)],
    ["ticketService.removeLabel", "delete", "/api/tickets/1/labels/2", () => ticketService.removeLabel(1, 2)],
    ["ticketService.getTicketById", "get", "/api/tickets/1/detail", () => ticketService.getTicketById(1)],
    ["labelService.deactivateLabel", "patch", "/api/labels/1/deactivate", () => labelService.deactivateLabel(1)],
    ["labelService.activateLabel", "patch", "/api/labels/1/activate", () => labelService.activateLabel(1)],
    ["labelService.getActiveLabels", "get", "/api/labels/active", () => labelService.getActiveLabels()],
    ["labelService.createLabel", "post", "/api/labels", () => labelService.createLabel({ name: "x" })],
    ["labelService.updateLabel", "put", "/api/labels/1", () => labelService.updateLabel(1, { name: "x" })],
    ["userService.getUserById", "get", "/api/users/1", () => userService.getUserById(1)],
    ["userService.createUser", "post", "/api/users", () => userService.createUser({ name: "x" })],
    ["userService.updateUser", "put", "/api/users/1", () => userService.updateUser(1, { name: "x" })],
    ["userService.toggleUserActive", "patch", "/api/users/1/active", () => userService.toggleUserActive(1)],
    ["userService.deactivateUser", "patch", "/api/users/1/active", () => userService.deactivateUser(1, "a@b.c")],
    ["notificationService.getPaginatedNotifications", "get", "/api/notifications", () => notificationService.getPaginatedNotifications()],
    ["notificationService.markAsRead", "put", "/api/notifications/3/read", () => notificationService.markAsRead(3)],
    ["notificationService.markAllAsRead", "put", "/api/notifications/read-all", () => notificationService.markAllAsRead()],
    ["ticketMessageService.createMessage", "post", "/api/tickets/1/messages", () => ticketMessageService.createMessage(1, { text: "x" })],
    ["ticketMessageService.deleteMessage", "delete", "/api/tickets/1/messages/2", () => ticketMessageService.deleteMessage(1, 2)],
  ])("%s", async (_name, method, path, call) => {
    respond(method, path);
    await expect(call()).resolves.toEqual(BODY);
  });

  it("las listas paginadas siguen resolviendo al array content", async () => {
    const items = [{ id: 1 }, { id: 2 }];
    respond("get", "/api/users", page(items));
    respond("get", "/api/users/admins", page(items));
    respond("get", "/api/tickets/my-tickets", page(items));
    respond("get", "/api/tickets/assigned", page(items));
    respond("get", "/api/tickets", page(items));
    respond("get", "/api/labels", page(items));
    respond("get", "/api/labels/filter", page(items));

    for (const call of [
      userService.getAllUsers,
      userService.getAllAdmins,
      ticketService.getMyTickets,
      ticketService.getAssignedTickets,
      ticketService.getAllTickets,
      labelService.getAllLabels,
      () => labelService.searchLabels("a"),
    ]) {
      await expect(call()).resolves.toEqual(items);
    }
  });

  it("getUserActiveTickets filtra los CLOSED del cuerpo", async () => {
    respond("get", "/api/tickets/my-tickets", [
      { id: 1, status: "OPEN" },
      { id: 2, status: "CLOSED" },
    ]);
    await expect(userService.getUserActiveTickets(5)).resolves.toEqual([{ id: 1, status: "OPEN" }]);
  });

  it("getMessagesByTicketId mantiene su fallback content ?? data ?? []", async () => {
    respond("get", "/api/tickets/1/messages", page([{ id: 1 }]));
    await expect(ticketMessageService.getMessagesByTicketId(1)).resolves.toEqual([{ id: 1 }]);
    respond("get", "/api/tickets/1/messages", [{ id: 2 }]);
    await expect(ticketMessageService.getMessagesByTicketId(1)).resolves.toEqual([{ id: 2 }]);
    respond("get", "/api/tickets/1/messages", null);
    await expect(ticketMessageService.getMessagesByTicketId(1)).resolves.toEqual([]);
  });

  it("assignLabels(1, [2, 3]) resuelve a un array de dos cuerpos", async () => {
    respond("post", "/api/tickets/1/labels/2", { id: 2 });
    respond("post", "/api/tickets/1/labels/3", { id: 3 });
    await expect(ticketService.assignLabels(1, [2, 3])).resolves.toEqual([{ id: 2 }, { id: 3 }]);
  });

  it("una llamada sin cuerpo no resuelve a la respuesta de axios", async () => {
    server.use(http.patch(`${BASE}/api/tickets/1/reopen`, () => new HttpResponse(null, { status: 204 })));
    const result = await ticketService.reopenTicket(1);
    expect(result?.status).toBeUndefined();
    expect(result?.headers).toBeUndefined();
  });

  it("login resuelve a { token, user } con el token sin Bearer", async () => {
    respond(
      "post",
      "/login",
      { userId: 1, name: "Ana", email: "ana@test.com", roles: ["ROLE_ADMIN"] },
      { headers: { Authorization: "Bearer tok123" } },
    );
    await expect(authService.login({ email: "ana@test.com", password: "x" })).resolves.toEqual({
      token: "tok123",
      user: { id: 1, name: "Ana", email: "ana@test.com", roles: ["ROLE_ADMIN"] },
    });
  });

  it("un fallo sigue rechazando con el error de axios con friendlyMessage", async () => {
    respond("get", "/api/tickets/1/detail", { mensaje: "No existe" }, { status: 404 });
    await expect(ticketService.getTicketById(1)).rejects.toMatchObject({ friendlyMessage: "No existe" });
  });
});
