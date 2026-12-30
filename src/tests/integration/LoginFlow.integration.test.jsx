import React from "react";
import { describe, it, expect, beforeAll, afterEach, afterAll, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import theme from "../../styles/theme.js";
import { AuthProvider } from "../../context/AuthContext.jsx";
import LoginForm from "../../components/login/LoginForm.jsx";
import ProtectedRoute from "../../routes/ProtectedRoute.jsx";

const ADMIN_RESPONSE = {
  userId: 1,
  name: "Admin Test",
  email: "admin@cohispania.com",
  roles: ["ROLE_ADMIN"],
};

const EMPLOYEE_RESPONSE = {
  userId: 2,
  name: "Employee Test",
  email: "emp@cohispania.com",
  roles: ["ROLE_EMPLOYEE"],
};

let loginRequest;

const server = setupServer(
  http.get("http://localhost:8080/api/auth/me", () => HttpResponse.json({ mensaje: "No autenticado" }, { status: 401 })),
  http.get("http://localhost:8080/api/auth/csrf", () => HttpResponse.json({ token: "csrf-login", headerName: "X-CSRF-TOKEN" })),
  http.post("http://localhost:8080/login", ({ request }) => {
    loginRequest = request;
    return HttpResponse.json(ADMIN_RESPONSE);
  }),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const renderLoginFlow = () =>
  render(
    <ThemeProvider theme={theme}>
      <AuthProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginForm />} />
            <Route path="/all-tickets" element={<div>Panel Admin</div>} />
            <Route path="/my-tickets" element={<div>Mis Tickets</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  );

const fillAndSubmit = async (email, password) => {
  await userEvent.type(await screen.findByPlaceholderText("tu.nombre@cohispania.com"), email);
  await userEvent.type(screen.getByPlaceholderText("••••••••"), password);
  await userEvent.click(screen.getByRole("button", { name: /iniciar sesión/i }));
};

describe("Integración — Flujo de login", () => {
  beforeEach(() => {
    localStorage.clear();
    loginRequest = undefined;
  });

  it("login ADMIN: navega a /all-tickets y no guarda token ni usuario en localStorage", async () => {
    renderLoginFlow();
    await fillAndSubmit("admin@cohispania.com", "password123");

    await waitFor(() => {
      expect(screen.getByText("Panel Admin")).toBeInTheDocument();
    });

    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(loginRequest.headers.get("authorization")).toBeNull();
    expect(loginRequest.credentials).toBe("include");
  });

  it("login EMPLOYEE: navega a /my-tickets", async () => {
    server.use(http.post("http://localhost:8080/login", () => HttpResponse.json(EMPLOYEE_RESPONSE)));

    renderLoginFlow();
    await fillAndSubmit("emp@cohispania.com", "password123");

    await waitFor(() => {
      expect(screen.getByText("Mis Tickets")).toBeInTheDocument();
    });
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("credenciales incorrectas: muestra error y no navega", async () => {
    server.use(http.post("http://localhost:8080/login", () => HttpResponse.json({ message: "Unauthorized" }, { status: 401 })));

    renderLoginFlow();
    await fillAndSubmit("wrong@test.com", "wrongpass");

    await waitFor(() => {
      expect(screen.getByText("Credenciales incorrectas. Comprueba tu email y contraseña.")).toBeInTheDocument();
    });

    expect(screen.queryByText("Panel Admin")).not.toBeInTheDocument();
  });

  it("error de servidor 500: api.js asigna friendlyMessage y se muestra al usuario", async () => {
    server.use(http.post("http://localhost:8080/login", () => HttpResponse.json({ message: "Internal Server Error" }, { status: 500 })));

    renderLoginFlow();
    await fillAndSubmit("test@test.com", "password123");

    await waitFor(() => {
      expect(screen.getByText("Ocurrió un error inesperado")).toBeInTheDocument();
    });
  });

  it("ruta protegida sin sesión: redirige a /login y tras el login vuelve a la URL pedida con su query", async () => {
    server.use(http.post("http://localhost:8080/login", () => HttpResponse.json(EMPLOYEE_RESPONSE)));
    const Where = () => {
      const { pathname, search } = useLocation();
      return <div>Estás en {pathname + search}</div>;
    };
    render(
      <ThemeProvider theme={theme}>
        <AuthProvider>
          <MemoryRouter initialEntries={["/detail-ticket/5?x=1"]}>
            <Routes>
              <Route path="/login" element={<LoginForm />} />
              <Route path="/detail-ticket/:id" element={<ProtectedRoute><Where /></ProtectedRoute>} />
              <Route path="/my-tickets" element={<div>Mis Tickets</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>,
    );

    await fillAndSubmit("emp@cohispania.com", "password123");

    expect(await screen.findByText("Estás en /detail-ticket/5?x=1")).toBeInTheDocument();
    expect(screen.queryByText("Mis Tickets")).not.toBeInTheDocument();
  });
});
