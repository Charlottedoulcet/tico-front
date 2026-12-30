import React from "react";
import { describe, it, expect, beforeAll, afterEach, afterAll, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { http, HttpResponse, delay } from "msw";
import { setupServer } from "msw/node";

import { AuthProvider } from "../../context/AuthContext.jsx";
import ProtectedRoute from "../../routes/ProtectedRoute.jsx";
import RoleRoute from "../../routes/RoleRoute.jsx";

const ME = "http://localhost:8080/api/auth/me";
const ADMIN = { userId: 1, name: "Admin", email: "a@test.com", roles: ["ROLE_ADMIN"] };
const EMPLOYEE = { userId: 2, name: "Employee", email: "e@test.com", roles: ["ROLE_EMPLOYEE"] };

const server = setupServer(http.get(ME, () => HttpResponse.json({ mensaje: "No autenticado" }, { status: 401 })));

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const renderWithAuth = (ui) =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/target"]}>
        <Routes>
          <Route path="/login" element={<div>Página Login</div>} />
          <Route path="/my-tickets" element={<div>Mis Tickets</div>} />
          <Route path="/target" element={ui} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

describe("Integración — ProtectedRoute con AuthProvider real", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("si /me devuelve 401 redirige a /login", async () => {
    renderWithAuth(
      <ProtectedRoute>
        <div>Contenido protegido</div>
      </ProtectedRoute>,
    );

    expect(await screen.findByText("Página Login")).toBeInTheDocument();
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
  });

  it("con sesión válida en /me muestra el contenido protegido", async () => {
    server.use(http.get(ME, () => HttpResponse.json(ADMIN)));

    renderWithAuth(
      <ProtectedRoute>
        <div>Contenido protegido</div>
      </ProtectedRoute>,
    );

    expect(await screen.findByText("Contenido protegido")).toBeInTheDocument();
    expect(screen.queryByText("Página Login")).not.toBeInTheDocument();
  });

  it("un token y usuario en localStorage no dan acceso si /me dice 401", async () => {
    localStorage.setItem("token", "valid-token");
    localStorage.setItem("user", JSON.stringify({ id: 1, name: "Admin", roles: ["ROLE_ADMIN"] }));

    renderWithAuth(
      <ProtectedRoute>
        <div>Contenido protegido</div>
      </ProtectedRoute>,
    );

    expect(await screen.findByText("Página Login")).toBeInTheDocument();
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
  });

  it("mientras /me está pendiente no muestra la página ni redirige", async () => {
    server.use(
      http.get(ME, async () => {
        await delay(400);
        return HttpResponse.json(ADMIN);
      }),
    );

    renderWithAuth(
      <ProtectedRoute>
        <div>Contenido protegido</div>
      </ProtectedRoute>,
    );

    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
    expect(screen.queryByText("Página Login")).not.toBeInTheDocument();

    expect(await screen.findByText("Contenido protegido")).toBeInTheDocument();
  });
});

describe("Integración — RoleRoute con AuthProvider real", () => {
  it("usuario ADMIN puede acceder a la ruta de administración", async () => {
    server.use(http.get(ME, () => HttpResponse.json(ADMIN)));

    renderWithAuth(
      <ProtectedRoute>
        <RoleRoute role="ADMIN">
          <div>Panel Admin</div>
        </RoleRoute>
      </ProtectedRoute>,
    );

    expect(await screen.findByText("Panel Admin")).toBeInTheDocument();
    expect(screen.queryByText("Mis Tickets")).not.toBeInTheDocument();
  });

  it("usuario EMPLOYEE es redirigido a /my-tickets desde una ruta de admin", async () => {
    server.use(http.get(ME, () => HttpResponse.json(EMPLOYEE)));

    renderWithAuth(
      <ProtectedRoute>
        <RoleRoute role="ADMIN">
          <div>Panel Admin</div>
        </RoleRoute>
      </ProtectedRoute>,
    );

    expect(await screen.findByText("Mis Tickets")).toBeInTheDocument();
    expect(screen.queryByText("Panel Admin")).not.toBeInTheDocument();
  });

  it("sin sesión no puede acceder a ninguna ruta de rol", async () => {
    renderWithAuth(
      <ProtectedRoute>
        <RoleRoute role="ADMIN">
          <div>Panel Admin</div>
        </RoleRoute>
      </ProtectedRoute>,
    );

    expect(await screen.findByText("Página Login")).toBeInTheDocument();
    expect(screen.queryByText("Panel Admin")).not.toBeInTheDocument();
  });
});
