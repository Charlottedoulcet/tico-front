import React from "react";
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import { render, screen, act, waitFor, within } from "@testing-library/react";
import { AuthProvider } from "../context/AuthContext.jsx";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import ProtectedRoute from "../routes/ProtectedRoute.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import { useAuth } from "../context/useAuth.js";
import { api, resetCsrfToken } from "../services/api.js";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

// The real module, with resetCsrfToken wrapped in a spy, so the CSRF race can run with the real interceptor.
vi.mock("../services/api.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, resetCsrfToken: vi.fn(actual.resetCsrfToken) };
});

vi.mock("../services/authService.js", () => ({
  fetchCurrentUser: vi.fn(),
  logout: vi.fn(),
}));

import * as authService from "../services/authService.js";

const ANA = { id: 1, name: "Ana", email: "ana@test.com", roles: ["ROLE_ADMIN"] };

const TestComponent = () => {
  const auth = useAuth();
  const { user, loading, hasRole, login, logout } = auth;
  return (
    <div>
      <span data-testid="user">{user ? user.name : "null"}</span>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="hasToken">{String("token" in auth)}</span>
      <span data-testid="hasAdmin">{String(hasRole("ADMIN"))}</span>
      <span data-testid="hasEmployee">{String(hasRole("EMPLOYEE"))}</span>
      <button onClick={() => login({ user: ANA })}>login</button>
      <button onClick={logout}>logout</button>
    </div>
  );
};

const renderWithProvider = () =>
  render(
    <AuthProvider>
      <TestComponent />
    </AuthProvider>,
  );

const settled = () => waitFor(() => expect(screen.getByTestId("loading").textContent).toBe("false"));

describe("AuthContext", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    authService.fetchCurrentUser.mockRejectedValue({ response: { status: 401 } });
    authService.logout.mockResolvedValue(undefined);
  });

  it("al montar llama a fetchCurrentUser, está cargando y luego expone el usuario", async () => {
    let resolveMe;
    authService.fetchCurrentUser.mockReturnValue(new Promise((r) => (resolveMe = r)));
    renderWithProvider();

    expect(authService.fetchCurrentUser).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("loading").textContent).toBe("true");
    expect(screen.getByTestId("user").textContent).toBe("null");

    await act(async () => resolveMe(ANA));

    expect(screen.getByTestId("loading").textContent).toBe("false");
    expect(screen.getByTestId("user").textContent).toBe("Ana");
    expect(screen.getByTestId("hasAdmin").textContent).toBe("true");
    expect(screen.getByTestId("hasEmployee").textContent).toBe("false");
  });

  it("un 401 de /me deja sin usuario y termina de cargar", async () => {
    renderWithProvider();
    await settled();
    expect(screen.getByTestId("user").textContent).toBe("null");
  });

  it("no lee el usuario de localStorage", async () => {
    localStorage.setItem("token", "viejo");
    localStorage.setItem("user", JSON.stringify({ id: 2, name: "Luis", roles: ["ROLE_EMPLOYEE"] }));
    renderWithProvider();
    await settled();
    expect(screen.getByTestId("user").textContent).toBe("null");
  });

  it("elimina el token y el usuario antiguos de localStorage al iniciar", async () => {
    localStorage.setItem("token", "viejo");
    localStorage.setItem("user", JSON.stringify({ id: 2 }));
    renderWithProvider();
    await settled();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("un /me pendiente que devuelve 401 no borra a un usuario que ya hizo login", async () => {
    let rejectMe;
    authService.fetchCurrentUser.mockReturnValue(new Promise((_, reject) => (rejectMe = reject)));
    renderWithProvider();

    await act(async () => {
      screen.getByText("login").click();
    });
    await act(async () => rejectMe({ response: { status: 401 } }));

    expect(screen.getByTestId("user").textContent).toBe("Ana");
    expect(screen.getByTestId("loading").textContent).toBe("false");
  });

  it("un /me pendiente que responde con otro usuario no sustituye al del login", async () => {
    let resolveMe;
    authService.fetchCurrentUser.mockReturnValue(new Promise((r) => (resolveMe = r)));
    renderWithProvider();

    await act(async () => {
      screen.getByText("login").click();
    });
    await act(async () => resolveMe({ id: 9, name: "Otro", email: "o@test.com", roles: [] }));

    expect(screen.getByTestId("user").textContent).toBe("Ana");
  });

  it("no expone token en el contexto", async () => {
    renderWithProvider();
    await settled();
    expect(screen.getByTestId("hasToken").textContent).toBe("false");
  });

  it("login guarda solo el usuario, sin escribir en localStorage", async () => {
    renderWithProvider();
    await settled();
    await act(async () => {
      screen.getByText("login").click();
    });
    expect(screen.getByTestId("user").textContent).toBe("Ana");
    expect(screen.getByTestId("hasAdmin").textContent).toBe("true");
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("logout llama al endpoint de logout y limpia el usuario", async () => {
    authService.fetchCurrentUser.mockResolvedValue(ANA);
    renderWithProvider();
    await waitFor(() => expect(screen.getByTestId("user").textContent).toBe("Ana"));

    await act(async () => {
      screen.getByText("logout").click();
    });

    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("user").textContent).toBe("null");
  });

  it("logout limpia el usuario aunque falle la llamada al servidor", async () => {
    authService.fetchCurrentUser.mockResolvedValue(ANA);
    authService.logout.mockRejectedValue({ response: { status: 500 } });
    renderWithProvider();
    await waitFor(() => expect(screen.getByTestId("user").textContent).toBe("Ana"));

    await act(async () => {
      screen.getByText("logout").click();
    });

    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("user").textContent).toBe("null");
  });

  it("si falla el logout del servidor avisa de que la sesión puede seguir activa y permite reintentar", async () => {
    authService.fetchCurrentUser.mockResolvedValue(ANA);
    authService.logout.mockRejectedValueOnce({ response: { status: 500 } });
    renderWithProvider();
    await waitFor(() => expect(screen.getByTestId("user").textContent).toBe("Ana"));

    await act(async () => {
      screen.getByText("logout").click();
    });

    expect(screen.getByTestId("user").textContent).toBe("null");
    expect(screen.getByText(/Es posible que siga activa/)).toBeInTheDocument();

    await act(async () => {
      screen.getByRole("button", { name: "Reintentar" }).click();
    });

    expect(authService.logout).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByText(/Es posible que siga activa/)).not.toBeInTheDocument());
  });

  it("un localStorage que lanza error no impide cargar /me ni cerrar sesión localmente", async () => {
    authService.fetchCurrentUser.mockResolvedValue(ANA);
    const spy = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    renderWithProvider();
    await waitFor(() => expect(screen.getByTestId("user").textContent).toBe("Ana"));

    await act(async () => {
      screen.getByText("logout").click();
    });

    expect(screen.getByTestId("user").textContent).toBe("null");
    spy.mockRestore();
  });

  it("useAuth lanza error si se usa fuera del AuthProvider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<TestComponent />)).toThrow("useAuth debe usarse dentro de un AuthProvider");
    spy.mockRestore();
  });
});

describe("AuthContext: cierre de sesión entre pestañas", () => {
  let instances;
  let posted;

  // Fake BroadcastChannel: delivers to the other open instances with the same name.
  class FakeChannel {
    constructor(name) {
      this.name = name;
      this.closed = false;
      this.listeners = new Set();
      this.onmessage = null;
      instances.push(this);
    }
    postMessage(data) {
      posted.push(data);
      instances
        .filter((c) => c !== this && !c.closed && c.name === this.name)
        .forEach((c) => queueMicrotask(() => c.receive(data)));
    }
    receive(data) {
      if (this.closed) return;
      const event = { data };
      if (this.onmessage) this.onmessage(event);
      this.listeners.forEach((l) => l(event));
    }
    addEventListener(type, l) {
      if (type === "message") this.listeners.add(l);
    }
    removeEventListener(type, l) {
      this.listeners.delete(l);
    }
    close() {
      this.closed = true;
      this.listeners.clear();
      this.onmessage = null;
    }
  }

  const renderTab = async () => {
    const view = render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>,
    );
    const tab = within(view.container);
    await waitFor(() => expect(tab.getByTestId("loading").textContent).toBe("false"));
    await act(async () => {
      tab.getByText("login").click();
    });
    return { ...view, tab };
  };

  beforeEach(() => {
    instances = [];
    posted = [];
    vi.stubGlobal("BroadcastChannel", FakeChannel);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("un logout en una pestaña deja sin usuario a la otra, sin llamar de nuevo al servidor, y envía una sola señal", async () => {
    const a = await renderTab();
    const b = await renderTab();
    expect(b.tab.getByTestId("user").textContent).toBe("Ana");

    await act(async () => {
      a.tab.getByText("logout").click();
    });
    await waitFor(() => expect(b.tab.getByTestId("user").textContent).toBe("null"));
    await act(async () => {});

    expect(a.tab.getByTestId("user").textContent).toBe("null");
    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(posted).toHaveLength(1);
  });

  it("al desmontar el AuthProvider se cierra el canal o se quita el listener", async () => {
    const a = await renderTab();
    expect(instances.length).toBeGreaterThan(0);
    a.unmount();
    expect(instances.every((c) => c.closed || (c.listeners.size === 0 && !c.onmessage))).toBe(true);
  });

  it("sin BroadcastChannel el login y el logout siguen funcionando", async () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    authService.fetchCurrentUser.mockResolvedValue(ANA);
    renderWithProvider();
    await waitFor(() => expect(screen.getByTestId("user").textContent).toBe("Ana"));

    await act(async () => {
      screen.getByText("logout").click();
    });
    expect(screen.getByTestId("user").textContent).toBe("null");

    await act(async () => {
      screen.getByText("login").click();
    });
    expect(screen.getByTestId("user").textContent).toBe("Ana");
  });

  it("al recibir la señal se descarta el token CSRF para cancelar escrituras pendientes", async () => {
    const a = await renderTab();
    await renderTab();
    resetCsrfToken.mockClear();

    await act(async () => {
      a.tab.getByText("logout").click();
    });
    await act(async () => {});

    expect(resetCsrfToken).toHaveBeenCalledTimes(1);
  });

  it("si el servidor no confirma el logout, las otras pestañas avisan de que la sesión puede seguir activa", async () => {
    authService.logout.mockRejectedValue({ response: { status: 500 } });
    const a = await renderTab();
    const b = await renderTab();

    await act(async () => {
      a.tab.getByText("logout").click();
    });
    await act(async () => {});

    expect(b.tab.getByTestId("user").textContent).toBe("null");
    expect(screen.getAllByText(/Es posible que siga activa/).length).toBe(2);
    expect(posted).toEqual(["logout", "logout-failed"]);
  });

  it("el aviso de logout se envía antes de que el servidor responda", async () => {
    let release;
    authService.logout.mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const a = await renderTab();
    const b = await renderTab();

    await act(async () => {
      a.tab.getByText("logout").click();
    });

    expect(posted).toEqual(["logout"]);
    await waitFor(() => expect(b.tab.getByTestId("user").textContent).toBe("null"));
    await act(async () => {
      release();
    });
    expect(posted).toEqual(["logout"]);
  });

  describe("con el interceptor real y una escritura esperando /csrf", () => {
    let csrfCalls;
    let csrfGate;
    let writes;
    const server = setupServer(
      http.get("http://localhost:8080/api/auth/csrf", async () => {
        csrfCalls += 1;
        await csrfGate;
        return HttpResponse.json({ token: "csrf-1" });
      }),
      http.post("http://localhost:8080/api/tickets", () => {
        writes += 1;
        return HttpResponse.json({ ok: true });
      }),
    );

    beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
    afterAll(() => server.close());
    beforeEach(() => {
      csrfCalls = 0;
      writes = 0;
    });

    it("el logout de otra pestaña cancela la escritura y no se envía", async () => {
      let release;
      csrfGate = new Promise((resolve) => {
        release = resolve;
      });
      const a = await renderTab();
      const b = await renderTab();

      const write = api.post("/api/tickets", {}).catch((error) => error);
      await waitFor(() => expect(csrfCalls).toBe(1));

      await act(async () => {
        a.tab.getByText("logout").click();
      });
      await waitFor(() => expect(b.tab.getByTestId("user").textContent).toBe("null"));
      release();

      expect(await write).toMatchObject({ friendlyMessage: "La sesión ha cambiado. Repita la acción." });
      expect(writes).toBe(0);
    });
  });

  it("una página protegida abierta redirige a /login sin aviso de sesión caducada tras el logout de otra pestaña", async () => {
    const a = await renderTab();
    authService.fetchCurrentUser.mockResolvedValue(ANA);
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={["/"]}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <h1>Contenido protegido</h1>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Contenido protegido" })).toBeInTheDocument();

    await act(async () => {
      a.tab.getByText("logout").click();
    });

    await waitFor(() => expect(screen.queryByRole("heading", { name: "Contenido protegido" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: /iniciar sesión|entrar/i })).toBeInTheDocument();
    expect(screen.queryByText("Tu sesión ha caducado.")).not.toBeInTheDocument();
  });
});
