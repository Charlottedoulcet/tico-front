import React from "react";
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import theme from "../../styles/theme.js";
import { AuthProvider } from "../../context/AuthContext.jsx";
import ProtectedRoute from "../../routes/ProtectedRoute.jsx";
import Navbar from "../../components/layout/Navbar.jsx";

const BASE = "http://localhost:8080";
const EMPLOYEE = { userId: 2, name: "Ana García", email: "ana@test.com", roles: ["ROLE_EMPLOYEE"] };
const ADMIN = { userId: 1, name: "Carlos Admin", email: "c@test.com", roles: ["ROLE_ADMIN"] };

let logoutRequests;

const server = setupServer(
  http.get(`${BASE}/api/auth/me`, () => HttpResponse.json(EMPLOYEE)),
  http.get(`${BASE}/api/auth/csrf`, () => HttpResponse.json({ token: "csrf-nav", headerName: "X-CSRF-TOKEN" })),
  http.post(`${BASE}/api/auth/logout`, ({ request }) => {
    logoutRequests.push(request);
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen());
afterAll(() => server.close());

const renderNavbar = () =>
  render(
    <ThemeProvider theme={theme}>
      <AuthProvider>
        <MemoryRouter initialEntries={["/my-tickets"]}>
          <Routes>
            <Route path="/login" element={<div>Página Login</div>} />
            <Route
              path="*"
              element={
                <ProtectedRoute>
                  <Navbar />
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  );

const asAdmin = () => server.use(http.get(`${BASE}/api/auth/me`, () => HttpResponse.json(ADMIN)));

describe("Integración — Navbar según rol de usuario", () => {
  beforeEach(() => {
    logoutRequests = [];
    localStorage.clear();
  });

  afterEach(() => {
    server.resetHandlers();
  });

  describe("usuario EMPLOYEE", () => {
    it("muestra nombre, rol y items leídos de /me", async () => {
      renderNavbar();
      expect((await screen.findAllByText("Ana García")).length).toBeGreaterThan(0);
      expect(screen.getAllByText("Empleada").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Mis tickets").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Nuevo ticket").length).toBeGreaterThan(0);
    });

    it("NO muestra los items exclusivos de administración", async () => {
      renderNavbar();
      await screen.findAllByText("Ana García");
      expect(screen.queryAllByText("Todos los tickets")).toHaveLength(0);
      expect(screen.queryAllByText("Usuarios")).toHaveLength(0);
      expect(screen.queryAllByText("Etiquetas")).toHaveLength(0);
    });
  });

  describe("usuario ADMIN", () => {
    beforeEach(asAdmin);

    it("muestra el nombre, el rol y los items de gestión de admin", async () => {
      renderNavbar();
      expect((await screen.findAllByText("Carlos Admin")).length).toBeGreaterThan(0);
      expect(screen.getAllByText("Administrador").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Todos los tickets").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Usuarios").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Etiquetas").length).toBeGreaterThan(0);
    });

    it("NO muestra el botón Nuevo ticket", async () => {
      renderNavbar();
      await screen.findAllByText("Carlos Admin");
      expect(screen.queryAllByText("Nuevo ticket")).toHaveLength(0);
    });
  });

  describe("logout", () => {
    it("envía POST /api/auth/logout con X-CSRF-TOKEN y va a /login", async () => {
      renderNavbar();
      await userEvent.click(await screen.findByRole("button", { name: /cerrar sesión/i }));

      expect(await screen.findByText("Página Login")).toBeInTheDocument();
      expect(logoutRequests).toHaveLength(1);
      expect(logoutRequests[0].headers.get("x-csrf-token")).toBe("csrf-nav");
      expect(logoutRequests[0].headers.get("authorization")).toBeNull();
      expect(localStorage.getItem("token")).toBeNull();
      expect(localStorage.getItem("user")).toBeNull();
    });

    it("si el servidor falla, el usuario se limpia igualmente en local", async () => {
      server.use(http.post(`${BASE}/api/auth/logout`, () => HttpResponse.json({ mensaje: "boom" }, { status: 500 })));

      renderNavbar();
      await userEvent.click(await screen.findByRole("button", { name: /cerrar sesión/i }));

      await waitFor(() => {
        expect(screen.getByText("Página Login")).toBeInTheDocument();
      });
    });
  });
});
