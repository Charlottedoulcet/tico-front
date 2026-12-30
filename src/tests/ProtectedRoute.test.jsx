import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "../routes/ProtectedRoute";

vi.mock("../context/useAuth", () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from "../context/useAuth";

const renderWithRouter = (ui, { initialEntries = ["/"] } = {}) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/login" element={<div>Página Login</div>} />
        <Route path="/" element={ui} />
      </Routes>
    </MemoryRouter>,
  );

const page = (
  <ProtectedRoute>
    <div>Contenido protegido</div>
  </ProtectedRoute>
);

describe("ProtectedRoute", () => {
  it("redirige a /login si no hay usuario", () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    renderWithRouter(page);
    expect(screen.getByText("Página Login")).toBeInTheDocument();
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
  });

  it("renderiza los children si hay usuario", () => {
    useAuth.mockReturnValue({ user: { id: 1, name: "Ana", roles: [] }, loading: false });
    renderWithRouter(page);
    expect(screen.getByText("Contenido protegido")).toBeInTheDocument();
    expect(screen.queryByText("Página Login")).not.toBeInTheDocument();
  });

  it("no usa token: un token sin usuario no da acceso", () => {
    useAuth.mockReturnValue({ token: "fake-token", user: null, loading: false });
    renderWithRouter(page);
    expect(screen.getByText("Página Login")).toBeInTheDocument();
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
  });

  it("mientras carga no muestra ni la página ni redirige", () => {
    useAuth.mockReturnValue({ user: null, loading: true });
    renderWithRouter(page);
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
    expect(screen.queryByText("Página Login")).not.toBeInTheDocument();
  });
});
