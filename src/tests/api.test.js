import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { api, resetCsrfToken } from "../services/api.js";
import * as authService from "../services/authService.js";

const BASE = "http://localhost:8080";
const USER_BODY = { userId: 1, name: "Ana", email: "ana@test.com", roles: ["ROLE_ADMIN"] };

let csrfValue;
let csrfCalls;
let seen;
let csrfGate = null;

const server = setupServer(
  http.get(`${BASE}/api/auth/csrf`, async ({ request }) => {
    csrfCalls += 1;
    seen.push(request);
    const value = csrfValue;
    if (csrfGate) await csrfGate;
    return HttpResponse.json({ token: value, headerName: "X-CSRF-TOKEN" });
  }),
  http.all(`${BASE}/api/*`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json({ ok: true });
  }),
  http.post(`${BASE}/login`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json(USER_BODY);
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());

const lastTo = (method, path) =>
  [...seen].reverse().find((r) => r.method === method && new URL(r.url).pathname === path);

describe("api.js: cookie de sesión y CSRF", () => {
  beforeEach(() => {
    csrfValue = "csrf-1";
    csrfCalls = 0;
    seen = [];
    csrfGate = null;
    resetCsrfToken();
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    server.resetHandlers();
  });

  it("una escritura que esperaba /csrf se cancela si cambia la sesión, y no se envía", async () => {
    let release;
    csrfGate = new Promise((resolve) => {
      release = resolve;
    });
    const firstWrite = api.post("/api/tickets", {}).catch((error) => error);
    await vi.waitFor(() => expect(csrfCalls).toBe(1));

    csrfValue = "csrf-2";
    csrfGate = null;
    await authService.login({ email: "a@b.c", password: "x" });
    release();

    expect(await firstWrite).toMatchObject({ friendlyMessage: "La sesión ha cambiado. Repita la acción." });
    expect(lastTo("POST", "/api/tickets")).toBeUndefined();

    await api.post("/api/tickets", {});
    expect(lastTo("POST", "/api/tickets").headers.get("x-csrf-token")).toBe("csrf-2");
  });

  it("un 401 tardío de un /csrf antiguo no redirige al usuario que acaba de entrar", async () => {
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(`${BASE}/api/auth/csrf`, async () => {
        csrfCalls += 1;
        await gate;
        return new HttpResponse(null, { status: 401 });
      }),
    );
    const firstWrite = api.post("/api/tickets", {}).catch((error) => error);
    await vi.waitFor(() => expect(csrfCalls).toBe(1));

    await authService.login({ email: "a@b.c", password: "x" });
    vi.stubGlobal("location", { href: "" });
    release();

    expect(await firstWrite).toMatchObject({ friendlyMessage: "La sesión ha cambiado. Repita la acción." });
    expect(window.location.href).toBe("");
    expect(lastTo("POST", "/api/tickets")).toBeUndefined();
  });

  it("un 401 tardío de una petición de una sesión anterior no redirige a /login?expired=1", async () => {
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    let reached = false;
    server.use(
      http.get(`${BASE}/api/tickets`, async () => {
        reached = true;
        await gate;
        return new HttpResponse(null, { status: 401 });
      }),
    );
    const inFlight = api.get("/api/tickets").catch((error) => error);
    await vi.waitFor(() => expect(reached).toBe(true));
    vi.stubGlobal("location", { href: "", pathname: "/my-tickets" });

    resetCsrfToken();
    release();

    await inFlight;
    expect(window.location.href).toBe("");
  });

  it("un 401 tardío de una sesión anterior conserva el mensaje del servidor en friendlyMessage", async () => {
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    let reached = false;
    server.use(
      http.post(`${BASE}/api/auth/password/reset`, async () => {
        reached = true;
        await gate;
        return HttpResponse.json({ mensaje: "El enlace ha caducado" }, { status: 401 });
      }),
    );
    const inFlight = api.post("/api/auth/password/reset", {}).catch((error) => error);
    await vi.waitFor(() => expect(reached).toBe(true));

    resetCsrfToken();
    release();

    expect(await inFlight).toMatchObject({ friendlyMessage: "El enlace ha caducado" });
  });

  it("ninguna petición lleva Authorization, aunque haya un token antiguo en localStorage, y se envían con credenciales", async () => {
    localStorage.setItem("token", "viejo");
    await api.get("/api/tickets");
    await api.post("/api/tickets", { title: "x" });
    await authService.login({ email: "a@b.c", password: "x" });

    expect(seen.length).toBeGreaterThan(0);
    for (const req of seen) {
      expect(req.headers.get("authorization")).toBeNull();
      expect(req.credentials).toBe("include");
    }
  });

  it.each(["post", "put", "patch", "delete"])("%s a un endpoint protegido envía X-CSRF-TOKEN con el valor de /csrf", async (method) => {
    await api[method]("/api/tickets/1", method === "delete" ? undefined : { a: 1 });
    expect(lastTo(method.toUpperCase(), "/api/tickets/1").headers.get("x-csrf-token")).toBe("csrf-1");
  });

  it("GET no envía X-CSRF-TOKEN ni pide /csrf", async () => {
    await api.get("/api/tickets");
    expect(lastTo("GET", "/api/tickets").headers.get("x-csrf-token")).toBeNull();
    expect(csrfCalls).toBe(0);
  });

  it.each([
    ["/login"],
    ["/api/activation/activate"],
    ["/api/activation/resend"],
    ["/api/auth/password/request"],
    ["/api/auth/password/confirm"],
  ])("POST %s no pide /csrf y no lleva X-CSRF-TOKEN", async (path) => {
    await api.post(path, {});
    expect(csrfCalls).toBe(0);
    expect(lastTo("POST", path).headers.get("x-csrf-token")).toBeNull();
  });

  it("el valor CSRF no se guarda en localStorage", async () => {
    const setItem = vi.spyOn(localStorage, "setItem");
    await api.post("/api/tickets", {});
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it("tras un nuevo login se pide /csrf otra vez y se usa el nuevo valor", async () => {
    await api.post("/api/tickets", {});
    expect(lastTo("POST", "/api/tickets").headers.get("x-csrf-token")).toBe("csrf-1");

    csrfValue = "csrf-2";
    await authService.login({ email: "a@b.c", password: "x" });
    await api.post("/api/tickets", {});
    expect(lastTo("POST", "/api/tickets").headers.get("x-csrf-token")).toBe("csrf-2");
  });
});

describe("api.js: errores de sesión", () => {
  let resRejected;

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("location", { href: "", pathname: "/my-tickets" });
    resRejected = api.interceptors.response.handlers[0].rejected;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("401 en una llamada normal redirige a /login?expired=1 sin tocar localStorage", async () => {
    const setItem = vi.spyOn(localStorage, "setItem");
    const removeItem = vi.spyOn(localStorage, "removeItem");
    const error = { response: { status: 401, data: {} }, config: { url: "/api/tickets" } };

    await expect(resRejected(error)).rejects.toBeDefined();

    expect(window.location.href).toBe("/login?expired=1");
    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
  });

  it("401 en /login no redirige", async () => {
    const error = { response: { status: 401, data: {} }, config: { url: "/login" } };
    await expect(resRejected(error)).rejects.toBeDefined();
    expect(window.location.href).toBe("");
  });

  it("401 en /api/auth/me no redirige, para evitar un bucle en /login", async () => {
    const error = { response: { status: 401, data: {} }, config: { url: "/api/auth/me" } };
    await expect(resRejected(error)).rejects.toBeDefined();
    expect(window.location.href).toBe("");
  });

  it.each(["/activation", "/reset-password"])("401 estando en %s no redirige y rechaza con friendlyMessage", async (pathname) => {
    vi.stubGlobal("location", { href: "", pathname });
    const error = { response: { status: 401, data: {} }, config: { url: "/api/tickets" } };
    const rejected = await resRejected(error).catch((e) => e);
    expect(window.location.href).toBe("");
    expect(typeof rejected.friendlyMessage).toBe("string");
    expect(rejected.friendlyMessage.length).toBeGreaterThan(0);
  });

  it.each(["/api/activation/activate", "/api/activation/resend", "/api/auth/password/request", "/api/auth/password/confirm"])(
    "401 en %s no redirige, sea cual sea la página actual",
    async (url) => {
      const error = { response: { status: 401, data: {} }, config: { url } };
      const rejected = await resRejected(error).catch((e) => e);
      expect(window.location.href).toBe("");
      expect(typeof rejected.friendlyMessage).toBe("string");
    },
  );

  it("403 SESSION_FORBIDDEN redirige a /login?roleChanged=1 sin tocar localStorage", async () => {
    const removeItem = vi.spyOn(localStorage, "removeItem");
    const error = { response: { status: 403, data: { code: "SESSION_FORBIDDEN" } }, config: { url: "/api/admin" } };
    await expect(resRejected(error)).rejects.toBeDefined();
    expect(window.location.href).toBe("/login?roleChanged=1");
    expect(removeItem).not.toHaveBeenCalled();
  });

  it("403 de regla de negocio mantiene la sesión", async () => {
    const error = { response: { status: 403, data: { code: "ACTION_FORBIDDEN" } }, config: { url: "/api/tickets/5/messages" } };
    await expect(resRejected(error)).rejects.toBeDefined();
    expect(window.location.href).toBe("");
  });

  it("ECONNABORTED asigna friendlyMessage de timeout", async () => {
    const error = { code: "ECONNABORTED", config: { url: "/test" } };
    await expect(resRejected(error)).rejects.toMatchObject({
      friendlyMessage: "El servidor está tardando demasiado. Inténtelo de nuevo en unos segundos.",
    });
  });
});
