import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";

vi.mock("../context/useAuth", () => ({ useAuth: vi.fn() }));

vi.mock("../routes/ProtectedLayout", async () => {
  const { Outlet } = await vi.importActual("react-router-dom");
  return { default: () => <Outlet /> };
});
vi.mock("../components/login/LoginForm", () => ({
  default: () => <form aria-label="Formulario de login" />,
}));
vi.mock("../components/login/LoginBrand", () => ({ default: () => <div /> }));
vi.mock("../pages/MyTickets", () => ({
  default: () => {
    throw new Error("boom");
  },
}));
vi.mock("../pages/ActivationPage", () => ({ default: () => <div /> }));
vi.mock("../pages/TicketPage", () => ({ default: () => <div /> }));
vi.mock("../pages/ResetPasswordPage", () => ({ default: () => <div /> }));
vi.mock("../pages/DetailTicketPage", () => ({ default: () => <div /> }));
vi.mock("../pages/UsersPage", () => ({ default: () => <div /> }));
vi.mock("../pages/LabelsPage", () => ({ default: () => <div /> }));

import { useAuth } from "../context/useAuth";
import { router } from "../routes/router";

const LOGGED_OUT = { token: null, hasRole: () => false };
const USER = { token: "t", hasRole: () => false };
const ADMIN = { token: "t", hasRole: (r) => r === "ADMIN" };

const renderAt = (path) => {
  const memory = createMemoryRouter(router.routes, { initialEntries: [path] });
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={memory} />
    </ThemeProvider>,
  );
  return memory;
};

describe("páginas de error y rutas", () => {
  beforeEach(() => {
    useAuth.mockReturnValue(LOGGED_OUT);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("una dirección desconocida muestra la página no encontrada sin redirigir", () => {
    const memory = renderAt("/xyz");
    expect(
      screen.getByRole("heading", { level: 1, name: "Página no encontrada" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(memory.state.location.pathname).toBe("/xyz");
  });

  it.each([
    ["sin sesión", LOGGED_OUT, "/login"],
    ["usuario normal", USER, "/my-tickets"],
    ["admin", ADMIN, "/all-tickets"],
  ])("el enlace al inicio funciona (%s)", async (_n, auth, target) => {
    useAuth.mockReturnValue(auth);
    const memory = renderAt("/xyz");
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", target);
    await userEvent.tab();
    expect(link).toHaveFocus();
    await userEvent.click(link);
    expect(memory.state.location.pathname).toBe(target);
  });

  it("un fallo al renderizar muestra el error y Recargar con teclado", async () => {
    useAuth.mockReturnValue(USER);
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    renderAt("/my-tickets");
    expect(
      screen.getByRole("heading", { level: 1, name: "Algo ha salido mal" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Recargar" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["admin", ADMIN, "/all-tickets"],
    ["usuario normal", USER, "/my-tickets"],
  ])("con sesión, /login redirige (%s)", (_n, auth, target) => {
    useAuth.mockReturnValue(auth);
    const memory = renderAt("/login");
    expect(memory.state.location.pathname).toBe(target);
    expect(
      screen.queryByRole("form", { name: "Formulario de login" }),
    ).not.toBeInTheDocument();
  });

  it("sin sesión, /login muestra el formulario y las alertas", () => {
    renderAt("/login?activated=1&reset=1");
    expect(
      screen.getByRole("form", { name: "Formulario de login" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("/ sigue redirigiendo a /login", () => {
    const memory = renderAt("/");
    expect(memory.state.location.pathname).toBe("/login");
  });
});
