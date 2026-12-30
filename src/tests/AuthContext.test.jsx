import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import { AuthProvider } from "../context/AuthContext.jsx";
import { useAuth } from "../context/useAuth.js";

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
