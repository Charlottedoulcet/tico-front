import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import LoginPage from "../pages/LoginPage.jsx";

let mockUser = null;
vi.mock("../context/useAuth.js", () => ({
  useAuth: () => ({ user: mockUser, hasRole: (r) => mockUser?.roles?.includes(`ROLE_${r}`) ?? false, login: vi.fn() }),
}));

vi.mock("../components/login/LoginForm.jsx", () => ({
  default: () => <div />,
}));

const EXPIRED = "Tu sesión ha caducado.";

const renderAt = (url, state) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[state ? { pathname: url, state } : url]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/my-tickets" element={<h1>Mis tickets</h1>} />
          <Route path="/all-tickets" element={<h1>Todos los tickets</h1>} />
          <Route path="/users" element={<h1>Usuarios</h1>} />
          <Route path="/detail-ticket/:id" element={<h1>Detalle</h1>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe("LoginPage: sesión caducada", () => {
  beforeEach(() => {
    mockUser = null;
  });

  it("con ?expired=1 muestra el aviso en una alerta", () => {
    renderAt("/login?expired=1");
    expect(screen.getByRole("alert")).toHaveTextContent(EXPIRED);
  });

  it("sin el parámetro no muestra el aviso", () => {
    renderAt("/login");
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("con un usuario ya autenticado redirige a sus tickets y no muestra el aviso", () => {
    mockUser = { id: 1, name: "Luis", roles: ["ROLE_EMPLOYEE"] };
    renderAt("/login?expired=1");
    expect(screen.getByRole("heading", { name: "Mis tickets" })).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
  });
});

describe("LoginPage: destino con sesión iniciada", () => {
  beforeEach(() => {
    mockUser = null;
  });

  it("va a state.from si el rol lo permite", () => {
    mockUser = { id: 1, name: "Luis", roles: ["ROLE_EMPLOYEE"] };
    renderAt("/login", { from: "/detail-ticket/5?x=1" });
    expect(screen.getByRole("heading", { name: "Detalle" })).toBeInTheDocument();
  });

  it("un no admin con from a /users va a sus tickets", () => {
    mockUser = { id: 1, name: "Luis", roles: ["ROLE_EMPLOYEE"] };
    renderAt("/login", { from: "/users" });
    expect(screen.getByRole("heading", { name: "Mis tickets" })).toBeInTheDocument();
  });

  it("un admin con from a /users va a /users", () => {
    mockUser = { id: 2, name: "Ana", roles: ["ROLE_ADMIN"] };
    renderAt("/login", { from: "/users" });
    expect(screen.getByRole("heading", { name: "Usuarios" })).toBeInTheDocument();
  });

  it.each(["//evil.com", "https://x", "/login/"])("ignora un from no válido (%s)", (from) => {
    mockUser = { id: 2, name: "Ana", roles: ["ROLE_ADMIN"] };
    renderAt("/login", { from });
    expect(screen.getByRole("heading", { name: "Todos los tickets" })).toBeInTheDocument();
  });
});
