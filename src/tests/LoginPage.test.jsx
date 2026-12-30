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

const renderAt = (url) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/my-tickets" element={<h1>Mis tickets</h1>} />
          <Route path="/all-tickets" element={<h1>Todos los tickets</h1>} />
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
