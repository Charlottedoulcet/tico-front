import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { SnackbarProvider } from "notistack";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import DetailTicketPage from "../pages/DetailTicketPage.jsx";

// useBlocker needs a data router; the blocker behaviour is out of scope here.
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useBlocker: () => ({ state: "unblocked" }) };
});

vi.mock("../context/useAuth.js", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/ticketService", () => ({
  ticketService: {
    getTicketById: vi.fn(),
    changePriority: vi.fn(),
    assignLabels: vi.fn(),
    removeLabel: vi.fn(),
  },
  reopenTicket: vi.fn(),
}));

vi.mock("../services/ticketMessageService", () => ({
  ticketMessageService: {
    getMessagesByTicketId: vi.fn(),
    createMessage: vi.fn(),
  },
}));

vi.mock("../services/labelService", () => ({
  labelService: { getActiveLabels: vi.fn() },
}));

vi.mock("../services/userService", () => ({
  userService: { getAllAdmins: vi.fn() },
}));

import { useAuth } from "../context/useAuth.js";
import { ticketService } from "../services/ticketService";
import { ticketMessageService } from "../services/ticketMessageService";
import { labelService } from "../services/labelService";
import { userService } from "../services/userService";

const MESSAGE = "No se han podido cargar los datos.";
const admin = { id: 1, name: "Admin", email: "admin@test.com", roles: ["ROLE_ADMIN"] };

const ticket = {
  id: 1,
  title: "Ticket A",
  description: "Descripcion A",
  status: "OPEN",
  priority: "MEDIUM",
  labels: [],
  createdAt: "2025-01-01T10:00:00Z",
  createdById: 2,
  createdByName: "Otro",
  assignedToId: 1,
  assignedToName: "Admin",
};

const message = {
  id: 11,
  content: "Mensaje de A",
  authorName: "Otro",
  authorRole: "ROLE_EMPLOYEE",
  createdAt: "2025-01-02T10:00:00Z",
};

const renderPage = () =>
  render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={["/tickets/1"]}>
          <Routes>
            <Route path="/tickets/:id" element={<DetailTicketPage />} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );

describe("DetailTicketPage: errores de carga", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: admin });
    ticketService.getTicketById.mockResolvedValue(ticket);
    ticketMessageService.getMessagesByTicketId.mockResolvedValue([message]);
    labelService.getActiveLabels.mockResolvedValue([]);
    userService.getAllAdmins.mockResolvedValue([]);
  });

  it("un 404 muestra 'Ticket no encontrado' y no ofrece reintentar", async () => {
    ticketService.getTicketById.mockRejectedValue({ response: { status: 404 }, friendlyMessage: "No existe" });
    renderPage();

    expect(await screen.findByText("Ticket no encontrado")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });

  it.each([
    ["un 500", { response: { status: 500 }, friendlyMessage: "Error del servidor" }],
    ["un error de red", { friendlyMessage: "Sin conexión" }],
  ])("%s muestra el error de carga y reintentar carga el ticket", async (_name, error) => {
    const user = userEvent.setup();
    ticketService.getTicketById.mockRejectedValueOnce(error);
    renderPage();

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.getByText(MESSAGE)).toHaveAttribute("role", "alert");
    expect(screen.queryByText("Ticket no encontrado")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByRole("heading", { name: "Ticket A" })).toBeInTheDocument();
    expect(ticketService.getTicketById).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("si falla el historial muestra el error en la tarjeta y reintentar carga los mensajes", async () => {
    const user = userEvent.setup();
    ticketMessageService.getMessagesByTicketId.mockRejectedValueOnce({ friendlyMessage: "Fallo historial" });
    renderPage();

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.getByText(MESSAGE)).toHaveAttribute("role", "alert");
    expect(screen.queryByText("No hay mensajes aún.")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("sin errores, un historial vacío sigue mostrando 'No hay mensajes aún.'", async () => {
    ticketMessageService.getMessagesByTicketId.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText("No hay mensajes aún.")).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });

  it("si la página 2 del historial falla conserva los mensajes y muestra el error debajo", async () => {
    const fullPage = Array.from({ length: 10 }, (_, i) => ({
      ...message,
      id: 100 + i,
      content: `Mensaje ${i}`,
    }));
    ticketMessageService.getMessagesByTicketId.mockImplementation((_id, page) =>
      page === 0 ? Promise.resolve(fullPage) : Promise.reject({ friendlyMessage: "Fallo página 2" })
    );
    renderPage();
    expect(await screen.findByText("Mensaje 0")).toBeInTheDocument();

    // jsdom has no layout, so every scroll counts as reaching the bottom: scroll the
    // ancestors of the list until the next page is requested.
    const calls = () => ticketMessageService.getMessagesByTicketId.mock.calls.length;
    const before = calls();
    let node = screen.getByText("Mensaje 0").parentElement;
    while (node && calls() === before) {
      fireEvent.scroll(node);
      node = node.parentElement;
    }
    expect(calls()).toBeGreaterThan(before);

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.getByText("Mensaje 0")).toBeInTheDocument();
    expect(screen.queryByText("No hay mensajes aún.")).not.toBeInTheDocument();
  });

  it("si falla la página 2 del historial, hacer scroll no salta esa página y reintentar la repite", async () => {
    const user = userEvent.setup();
    const fullPage = Array.from({ length: 10 }, (_, i) => ({ ...message, id: 100 + i, content: `Mensaje ${i}` }));
    let failPage1 = true;
    ticketMessageService.getMessagesByTicketId.mockImplementation((_id, page) => {
      if (page === 0) return Promise.resolve(fullPage);
      if (failPage1) return Promise.reject({ friendlyMessage: "Fallo página 2" });
      return Promise.resolve([{ ...message, id: 200, content: "Mensaje de la página 2" }]);
    });
    renderPage();
    expect(await screen.findByText("Mensaje 0")).toBeInTheDocument();

    const pagesRequested = () => ticketMessageService.getMessagesByTicketId.mock.calls.map((c) => c[1]);
    const scrollUntilRequested = () => {
      const before = pagesRequested().length;
      let node = screen.getByText("Mensaje 0").parentElement;
      while (node && pagesRequested().length === before) {
        fireEvent.scroll(node);
        node = node.parentElement;
      }
    };
    scrollUntilRequested();
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText("— Fin del historial —")).not.toBeInTheDocument();

    // Scrolling again while the error is shown must not request page 3.
    const node = screen.getByText("Mensaje 0").parentElement;
    for (let n = node; n; n = n.parentElement) fireEvent.scroll(n);
    expect(pagesRequested()).toEqual([0, 1]);

    failPage1 = false;
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Mensaje de la página 2")).toBeInTheDocument();
    expect(pagesRequested()).toEqual([0, 1, 1]);
  });

  it("si falla el refresco del historial tras enviar, reintentar sustituye el historial", async () => {
    const user = userEvent.setup();
    ticketMessageService.getMessagesByTicketId.mockResolvedValueOnce([message]);
    ticketMessageService.getMessagesByTicketId.mockRejectedValueOnce({ friendlyMessage: "Fallo refresco" });
    ticketMessageService.getMessagesByTicketId.mockResolvedValueOnce([{ ...message, id: 12, content: "Mensaje nuevo" }]);
    ticketMessageService.createMessage.mockResolvedValue({});
    renderPage();
    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText("Escribe una respuesta..."), "Respuesta");
    await user.click(screen.getByRole("button", { name: "Enviar respuesta" }));
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Mensaje nuevo")).toBeInTheDocument();
    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();
  });

  it("si falla un refresco del ticket ya cargado muestra el error de carga", async () => {
    const user = userEvent.setup();
    const refreshAndFail = async (error) => {
      ticketService.getTicketById.mockResolvedValueOnce(ticket);
      ticketService.getTicketById.mockRejectedValueOnce(error);
      ticketService.changePriority.mockResolvedValue({});
      renderPage();
      await user.click(await screen.findByRole("button", { name: "Cambiar" }));
      await user.click(screen.getByRole("radio", { name: /Alta/ }));
      await user.click(screen.getByRole("button", { name: "Guardar Cambios" }));
      await user.click(await screen.findByRole("button", { name: "Confirmar" }));
    };

    await refreshAndFail({ response: { status: 500 }, friendlyMessage: "Error del servidor" });
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ticket A" })).not.toBeInTheDocument();
  });

  it("si un refresco del ticket ya cargado devuelve 404 muestra 'Ticket no encontrado' sin reintentar", async () => {
    const user = userEvent.setup();
    ticketService.getTicketById.mockResolvedValueOnce(ticket);
    ticketService.getTicketById.mockRejectedValueOnce({ response: { status: 404 }, friendlyMessage: "No existe" });
    ticketService.changePriority.mockResolvedValue({});
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Cambiar" }));
    await user.click(screen.getByRole("radio", { name: /Alta/ }));
    await user.click(screen.getByRole("button", { name: "Guardar Cambios" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText("Ticket no encontrado")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ticket A" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("si fallan las etiquetas el desplegable de añadir etiqueta avisa y está deshabilitado", async () => {
    const user = userEvent.setup();
    labelService.getActiveLabels.mockRejectedValue({ friendlyMessage: "Fallo etiquetas" });
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Cambiar" }));

    expect(await screen.findByText("No se han podido cargar las etiquetas.")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Añadir etiqueta/ })).toHaveAttribute("aria-disabled", "true");
  });

  it("si fallan los administradores el desplegable avisa y está deshabilitado", async () => {
    userService.getAllAdmins.mockRejectedValue({ friendlyMessage: "Fallo admins" });
    renderPage();

    expect(await screen.findByText("No se han podido cargar los administradores.")).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-disabled", "true");
  });

  it("con la carga correcta los desplegables no muestran avisos", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Cambiar" }));

    expect(screen.queryByText("No se han podido cargar las etiquetas.")).not.toBeInTheDocument();
    expect(screen.queryByText("No se han podido cargar los administradores.")).not.toBeInTheDocument();
  });
});
