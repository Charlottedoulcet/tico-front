import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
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

const server = setupServer(
  http.get(`${BASE}/api/auth/csrf`, () => HttpResponse.json({ token: "csrf-test", headerName: "X-CSRF-TOKEN" })),
);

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
    ["ticketService.changePriority", "patch", "/api/tickets/1/priority", () => ticketService.changePriority(1, "HIGH")],
    ["ticketService.assignAdmin", "patch", "/api/tickets/1/assign-admin", () => ticketService.assignAdmin(1, 2)],
    ["ticketService.removeLabel", "delete", "/api/tickets/1/labels/2", () => ticketService.removeLabel(1, 2)],
    ["ticketService.getTicketById", "get", "/api/tickets/1/detail", () => ticketService.getTicketById(1)],
    ["labelService.deactivateLabel", "patch", "/api/labels/1/deactivate", () => labelService.deactivateLabel(1)],
    ["labelService.activateLabel", "patch", "/api/labels/1/activate", () => labelService.activateLabel(1)],
    ["labelService.getActiveLabels", "get", "/api/labels/active", () => labelService.getActiveLabels()],
    ["labelService.createLabel", "post", "/api/labels", () => labelService.createLabel({ name: "x" })],
    ["labelService.updateLabel", "put", "/api/labels/1", () => labelService.updateLabel(1, { name: "x" })],
    ["userService.createUser", "post", "/api/users", () => userService.createUser({ name: "x" })],
    ["userService.updateUser", "put", "/api/users/1", () => userService.updateUser(1, { name: "x" })],
    ["userService.toggleUserActive", "patch", "/api/users/1/active", () => userService.toggleUserActive(1)],
    ["userService.deactivateUser", "patch", "/api/users/1/active", () => userService.deactivateUser(1, "a@b.c")],
    ["notificationService.getPaginatedNotifications", "get", "/api/notifications", () => notificationService.getPaginatedNotifications()],
    ["notificationService.markAsRead", "put", "/api/notifications/3/read", () => notificationService.markAsRead(3)],
    ["notificationService.markAllAsRead", "put", "/api/notifications/read-all", () => notificationService.markAllAsRead()],
    ["ticketMessageService.createMessage", "post", "/api/tickets/1/messages", () => ticketMessageService.createMessage(1, { text: "x" })],
  ])("%s", async (_name, method, path, call) => {
    respond(method, path);
    await expect(call()).resolves.toEqual(BODY);
  });

  it("las listas paginadas siguen resolviendo al array content", async () => {
    const items = [{ id: 1 }, { id: 2 }];
    respond("get", "/api/users", page(items));
    respond("get", "/api/users/admins", page(items));
    respond("get", "/api/labels", page(items));

    for (const call of [
      userService.getAllUsers,
      userService.getAllAdmins,
      labelService.getAllLabels,
    ]) {
      await expect(call()).resolves.toEqual(items);
    }
  });

  it("getAllAdmins devuelve los 45 admins de varias páginas, en orden y sin duplicados", async () => {
    const all = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, name: `Admin ${i + 1}` }));
    server.use(
      http.get(`${BASE}/api/users/admins`, ({ request }) => {
        const url = new URL(request.url);
        const p = Number(url.searchParams.get("page") ?? 0);
        const size = Number(url.searchParams.get("size") ?? 20);
        const content = all.slice(p * size, (p + 1) * size);
        const totalPages = Math.ceil(all.length / size);
        return HttpResponse.json({
          content,
          totalPages,
          totalElements: all.length,
          last: p >= totalPages - 1,
        });
      })
    );
    await expect(userService.getAllAdmins()).resolves.toEqual(all);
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

  it("login resuelve a { user } sin token", async () => {
    respond("post", "/login", { userId: 1, name: "Ana", email: "ana@test.com", roles: ["ROLE_ADMIN"] });
    await expect(authService.login({ email: "ana@test.com", password: "x" })).resolves.toEqual({
      user: { id: 1, name: "Ana", email: "ana@test.com", roles: ["ROLE_ADMIN"] },
    });
  });

  it("fetchCurrentUser lee /api/auth/me con el mismo mapeo", async () => {
    respond("get", "/api/auth/me", { userId: 3, name: "Luis", email: "l@test.com", roles: ["ROLE_EMPLOYEE"] });
    await expect(authService.fetchCurrentUser()).resolves.toEqual({
      id: 3,
      name: "Luis",
      email: "l@test.com",
      roles: ["ROLE_EMPLOYEE"],
    });
  });

  it("logout hace POST a /api/auth/logout", async () => {
    let called = false;
    server.use(
      http.post(`${BASE}/api/auth/logout`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await authService.logout();
    expect(called).toBe(true);
  });

  it("un fallo sigue rechazando con el error de axios con friendlyMessage", async () => {
    respond("get", "/api/tickets/1/detail", { mensaje: "No existe" }, { status: 404 });
    await expect(ticketService.getTicketById(1)).rejects.toMatchObject({ friendlyMessage: "No existe" });
  });
});

describe("notificationService.markAsRead: notificación ya leída", () => {
  it("trata un 404 como éxito", async () => {
    respond("put", "/api/notifications/3/read", { mensaje: "ya leída" }, { status: 404 });
    await expect(notificationService.markAsRead(3)).resolves.toMatchObject({ alreadyRead: true });
  });

  it("un 500 sigue rechazando", async () => {
    respond("put", "/api/notifications/3/read", { mensaje: "fallo" }, { status: 500 });
    await expect(notificationService.markAsRead(3)).rejects.toMatchObject({ response: { status: 500 } });
  });
});

describe("ticketService: listas de tickets paginadas en el servidor", () => {
  const seen = [];
  const answer = { content: [{ id: 1 }], totalElements: 23 };

  beforeEach(() => {
    seen.length = 0;
    for (const path of ["/api/tickets", "/api/tickets/my-tickets", "/api/tickets/assigned"]) {
      server.use(
        http.get(`${BASE}${path}`, ({ request }) => {
          const url = new URL(request.url);
          seen.push({ path: url.pathname, query: Object.fromEntries(url.searchParams) });
          return HttpResponse.json(answer);
        })
      );
    }
  });

  it.each([
    ["getMyTickets", "/api/tickets/my-tickets"],
    ["getAssignedTickets", "/api/tickets/assigned"],
    ["getAllTickets", "/api/tickets"],
  ])("%s envía los parámetros y devuelve la página completa", async (fn, path) => {
    const result = await ticketService[fn]({
      page: 2,
      size: 5,
      sort: "updatedAt,desc",
      status: "OPEN,IN_PROGRESS",
      search: "login",
      unassigned: true,
      priority: "HIGH",
      labelId: 4,
      assigneeId: 9,
    });

    expect(result).toEqual(answer);
    expect(seen).toEqual([
      {
        path,
        query: {
          page: "2",
          size: "5",
          sort: "updatedAt,desc",
          status: "OPEN,IN_PROGRESS",
          search: "login",
          unassigned: "true",
          priority: "HIGH",
          labelId: "4",
          assigneeId: "9",
        },
      },
    ]);
  });

  it("omite los parámetros vacíos o sin definir", async () => {
    await ticketService.getMyTickets({
      page: 0,
      size: 5,
      sort: undefined,
      status: "",
      search: null,
      unassigned: undefined,
      priority: undefined,
    });

    expect(seen).toHaveLength(1);
    expect(seen[0].query).toEqual({ page: "0", size: "5" });
  });
});

describe("ticketService: versión del ticket", () => {
  const seen = [];
  const capture = (method, path, reply = {}) =>
    server.use(
      http[method](`${BASE}${path}`, async ({ request }) => {
        const text = await request.text();
        seen.push({
          path: new URL(request.url).pathname,
          version: new URL(request.url).searchParams.get("version"),
          body: text ? JSON.parse(text) : null,
        });
        return HttpResponse.json(reply);
      }),
    );

  afterEach(() => {
    seen.length = 0;
  });

  it("closeTicket, changePriority y assignAdmin envían version en el cuerpo JSON junto a sus campos", async () => {
    capture("patch", "/api/tickets/1/close");
    capture("patch", "/api/tickets/1/priority");
    capture("patch", "/api/tickets/1/assign-admin");
    await ticketService.closeTicket(1, "fin", 4);
    await ticketService.changePriority(1, "HIGH", 5);
    await ticketService.assignAdmin(1, 2, 6);

    expect(seen.map((r) => r.body)).toEqual([
      { closingMessage: "fin", version: 4 },
      { priority: "HIGH", version: 5 },
      { adminId: 2, version: 6 },
    ]);
  });

  it("reopenTicket y removeLabel envían version como parámetro de query y no en el cuerpo", async () => {
    capture("patch", "/api/tickets/1/reopen");
    capture("delete", "/api/tickets/1/labels/2");
    await ticketService.reopenTicket(1, 7);
    await ticketService.removeLabel(1, 2, 8);

    expect(seen.map((r) => r.version)).toEqual(["7", "8"]);
    seen.forEach((r) => expect(r.body?.version).toBeUndefined());
  });

  it("assignLabels envía una etiqueta tras otra, cada una con la versión de la respuesta anterior", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const replies = { 2: 11, 3: 12, 4: 13 };
    server.use(
      http.post(`${BASE}/api/tickets/1/labels/:labelId`, async ({ request, params }) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        const text = await request.text();
        seen.push({
          path: new URL(request.url).pathname,
          version: new URL(request.url).searchParams.get("version"),
          body: text ? JSON.parse(text) : null,
        });
        await new Promise((r) => setTimeout(r, 20));
        inFlight -= 1;
        return HttpResponse.json({ id: Number(params.labelId), version: replies[params.labelId] });
      }),
    );

    const result = await ticketService.assignLabels(1, [2, 3, 4], 10);

    expect(maxInFlight).toBe(1);
    expect(seen.map((r) => [r.path, r.version])).toEqual([
      ["/api/tickets/1/labels/2", "10"],
      ["/api/tickets/1/labels/3", "11"],
      ["/api/tickets/1/labels/4", "12"],
    ]);
    seen.forEach((r) => expect(r.body?.version).toBeUndefined());
    expect(result.map((r) => r.id)).toEqual([2, 3, 4]);
  });
});
