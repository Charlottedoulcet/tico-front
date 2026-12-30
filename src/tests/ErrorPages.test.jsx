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
const ticketsState = vi.hoisted(() => ({ crash: false }));
vi.mock("../pages/MyTickets", () => ({
  default: ({ viewType }) => {
    if (ticketsState.crash) throw new Error("boom");
    return <div>{`Tickets ${viewType}`}</div>;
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

const LOGGED_OUT = { user: null, hasRole: () => false };
const USER = { user: { userId: 1 }, hasRole: () => false };
const ADMIN = { user: { userId: 2 }, hasRole: (r) => r === "ADMIN" };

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
    ticketsState.crash = false;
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
    ["sin sesión", LOGGED_OUT, "/login", "Formulario de login"],
    ["usuario normal", USER, "/my-tickets", "Tickets default"],
    ["admin", ADMIN, "/all-tickets", "Tickets all"],
  ])("el enlace al inicio funciona (%s)", async (_n, auth, target, content) => {
    useAuth.mockReturnValue(auth);
    const memory = renderAt("/xyz");
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", target);
    await userEvent.tab();
    expect(link).toHaveFocus();
    await userEvent.click(link);
    expect(memory.state.location.pathname).toBe(target);
    if (target === "/login") {
      expect(await screen.findByRole("form", { name: content })).toBeInTheDocument();
    } else {
      expect(await screen.findByText(content)).toBeInTheDocument();
    }
  });

  it("un fallo al renderizar muestra el error y Recargar con teclado", async () => {
    useAuth.mockReturnValue(USER);
    ticketsState.crash = true;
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

  it("un fallo en un loader muestra la página de error", async () => {
    const [root] = router.routes;
    const memory = createMemoryRouter(
      [
        {
          ...root,
          children: [
            ...root.children,
            {
              path: "/boom-loader",
              loader: () => {
                throw new Error("loader boom");
              },
              element: <div />,
            },
          ],
        },
      ],
      { initialEntries: ["/boom-loader"] },
    );
    render(
      <ThemeProvider theme={theme}>
        <RouterProvider router={memory} />
      </ThemeProvider>,
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Algo ha salido mal" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Recargar" })).toBeInTheDocument();
  });

  it("un fallo en una action muestra la página de error", async () => {
    const [root] = router.routes;
    const memory = createMemoryRouter(
      [
        {
          ...root,
          children: [
            ...root.children,
            {
              path: "/boom-action",
              action: () => {
                throw new Error("action boom");
              },
              element: <div />,
            },
          ],
        },
      ],
      { initialEntries: ["/boom-action"] },
    );
    render(
      <ThemeProvider theme={theme}>
        <RouterProvider router={memory} />
      </ThemeProvider>,
    );
    await memory.navigate("/boom-action", {
      formMethod: "post",
      formData: new FormData(),
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Algo ha salido mal" }),
    ).toBeInTheDocument();
  });

  it.each([
    ["admin", ADMIN, "/all-tickets", "Tickets all"],
    ["usuario normal", USER, "/my-tickets", "Tickets default"],
  ])("con sesión, /login redirige (%s)", (_n, auth, target, content) => {
    useAuth.mockReturnValue(auth);
    const memory = renderAt("/login");
    expect(memory.state.location.pathname).toBe(target);
    expect(screen.getByText(content)).toBeInTheDocument();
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
