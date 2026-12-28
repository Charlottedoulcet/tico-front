import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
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
  labelService: { getActiveLabels: vi.fn(() => Promise.resolve([])) },
}));

vi.mock("../services/userService", () => ({
  userService: { getAllAdmins: vi.fn(() => Promise.resolve([])) },
}));

import { useAuth } from "../context/useAuth.js";
import { ticketService } from "../services/ticketService";
import { ticketMessageService } from "../services/ticketMessageService";

const admin = { name: "Admin", email: "admin@test.com", roles: ["ROLE_ADMIN"] };

const makeTicket = (id, title) => ({
  id,
  title,
  description: `Descripcion ${title}`,
  status: "OPEN",
  priority: "MEDIUM",
  labels: [],
  createdAt: "2025-01-01T10:00:00Z",
  createdByName: "Otro",
  assignedToName: "Admin",
});

const makeMessage = (id, content) => ({
  id,
  content,
  authorName: "Otro",
  authorRole: "ROLE_EMPLOYEE",
  createdAt: "2025-01-02T10:00:00Z",
});

const TICKETS = {
  1: makeTicket(1, "Ticket A"),
  2: makeTicket(2, "Ticket B"),
};
const MESSAGES = {
  1: [makeMessage(11, "Mensaje de A")],
  2: [makeMessage(22, "Mensaje de B")],
};

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const renderPage = () => {
  render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={["/tickets/1"]}>
          <Link to="/tickets/2">Abrir B</Link>
          <Routes>
            <Route path="/tickets/:id" element={<DetailTicketPage />} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );
};

const goToB = () => userEvent.click(screen.getByRole("link", { name: "Abrir B" }));

describe("DetailTicketPage al cambiar de ticket", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: admin });
    ticketService.getTicketById.mockImplementation((id) => Promise.resolve(TICKETS[id]));
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) =>
      Promise.resolve(MESSAGES[id])
    );
    ticketMessageService.createMessage.mockResolvedValue({});
  });

  it("muestra solo el ticket nuevo y nada del anterior mientras carga", async () => {
    renderPage();
    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();

    const pendingMessages = deferred();
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) =>
      id === "2" ? pendingMessages.promise : Promise.resolve(MESSAGES[id])
    );
    await goToB();

    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();

    await act(async () => pendingMessages.resolve(MESSAGES[2]));
    expect(await screen.findByText("Mensaje de B")).toBeInTheDocument();
    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();
  });

  it("vacía la respuesta sin enviar del ticket anterior", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByPlaceholderText("Escribe una respuesta..."), "borrador de A");

    await goToB();

    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Escribe una respuesta...")).toHaveValue("");
  });

  it("cierra el modo edición del panel de prioridad y etiquetas", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Cambiar" }));
    expect(screen.getByRole("button", { name: "Guardar Cambios" })).toBeInTheDocument();

    await goToB();

    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar Cambios" })).not.toBeInTheDocument();
  });

  it("muestra la pantalla de carga y no el ticket anterior mientras el nuevo está pendiente", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Ticket A" })).toBeInTheDocument();

    const pendingTicket = deferred();
    ticketService.getTicketById.mockImplementation((id) =>
      id === "2" ? pendingTicket.promise : Promise.resolve(TICKETS[id])
    );
    await goToB();

    expect(screen.queryByRole("heading", { name: "Ticket A" })).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("muestra 'Ticket no encontrado' y no el anterior si el nuevo falla", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByPlaceholderText("Escribe una respuesta..."), "borrador de A");
    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();

    ticketService.getTicketById.mockImplementation((id) =>
      id === "2"
        ? Promise.reject({ response: { status: 404 }, friendlyMessage: "No se pudo cargar B" })
        : Promise.resolve(TICKETS[id])
    );
    await goToB();

    expect(await screen.findByText("Ticket no encontrado")).toBeInTheDocument();
    expect(await screen.findByText("No se pudo cargar B")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ticket A" })).not.toBeInTheDocument();
    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Escribe una respuesta...")).not.toBeInTheDocument();
  });

  it("ignora una respuesta tardía del ticket anterior", async () => {
    const lateA = deferred();
    ticketService.getTicketById.mockImplementation((id) =>
      id === "1" ? lateA.promise : Promise.resolve(TICKETS[id])
    );
    renderPage();
    await goToB();
    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();

    await act(async () => lateA.resolve(TICKETS[1]));

    expect(screen.getByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ticket A" })).not.toBeInTheDocument();
  });

  it("tras enviar una respuesta refresca el historial y vacía el campo", async () => {
    const user = userEvent.setup();
    renderPage();
    const box = await screen.findByPlaceholderText("Escribe una respuesta...");
    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();

    const callsBefore = ticketMessageService.getMessagesByTicketId.mock.calls.length;
    ticketMessageService.getMessagesByTicketId.mockImplementation(() =>
      Promise.resolve([...MESSAGES[1], makeMessage(12, "Respuesta nueva")])
    );
    await user.type(box, "Respuesta nueva");
    await user.click(screen.getByRole("button", { name: "Enviar respuesta" }));

    expect(await screen.findByText("Respuesta nueva", { selector: "p" })).toBeInTheDocument();
    await waitFor(() => expect(box).toHaveValue(""));
    expect(ticketMessageService.getMessagesByTicketId.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(screen.getByRole("heading", { name: "Ticket A" })).toBeInTheDocument();
  });
});
