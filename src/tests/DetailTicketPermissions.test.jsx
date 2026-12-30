import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { SnackbarProvider } from "notistack";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import TicketSidebar from "../components/detailTicket/TicketSidebar.jsx";
import TicketResponseBox from "../components/detailTicket/TicketResponseBox.jsx";
import AssignAdminPanel from "../components/detailTicket/AssignAdminPanel.jsx";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useBlocker: () => ({ state: "unblocked" }) };
});

vi.mock("../context/useAuth", () => ({ useAuth: vi.fn() }));

vi.mock("../services/ticketService", () => ({
  ticketService: {
    changePriority: vi.fn(),
    assignLabels: vi.fn(),
    removeLabel: vi.fn(),
    assignAdmin: vi.fn(),
  },
  reopenTicket: vi.fn(),
  closeTicket: vi.fn(),
}));
vi.mock("../services/ticketMessageService", () => ({
  ticketMessageService: { createMessage: vi.fn() },
}));
vi.mock("../services/labelService", () => ({
  labelService: { getActiveLabels: vi.fn(() => Promise.resolve([])) },
}));
vi.mock("../services/userService", () => ({
  userService: { getAllAdmins: vi.fn() },
}));

import { useAuth } from "../context/useAuth";
import { userService } from "../services/userService";

const baseTicket = {
  id: 1,
  title: "Ticket A",
  status: "OPEN",
  version: 1,
  priority: "MEDIUM",
  labels: [],
  createdAt: "2025-01-01T10:00:00Z",
  createdById: 10,
  createdByName: "Ana",
  assignedToId: 20,
  assignedToName: "Root",
};
const closedTicket = { ...baseTicket, status: "CLOSED" };

const employee = (over = {}) => ({ id: 10, name: "Ana", roles: ["ROLE_EMPLOYEE"], ...over });
const adminUser = (over = {}) => ({ id: 20, name: "Root", roles: ["ROLE_ADMIN"], ...over });

const renderAll = (user, ticket) => {
  useAuth.mockReturnValue({ user });
  const isAdmin = user.roles.includes("ROLE_ADMIN");
  return render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter>
          <TicketResponseBox ticket={ticket} />
          <TicketSidebar ticket={ticket} isAdmin={isAdmin} currentUser={user} onRefresh={vi.fn()} />
        </MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );
};

const replyBox = () => screen.queryByPlaceholderText("Escribe una respuesta...");

describe("Permisos del detalle por id de usuario", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userService.getAllAdmins.mockResolvedValue([]);
  });

  it("el empleado creador (mismo id) ve la caja de respuesta y puede reabrir su ticket", () => {
    renderAll(employee(), closedTicket);
    expect(screen.getByPlaceholderText("Conversación finalizada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reabrir mi ticket" })).toBeInTheDocument();
  });

  it("un empleado con el mismo nombre que el creador pero otro id no ve nada", () => {
    renderAll(employee({ id: 11 }), closedTicket);
    expect(screen.queryByPlaceholderText("Conversación finalizada")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reabrir mi ticket" })).not.toBeInTheDocument();
  });

  it("el admin asignado (mismo id) ve la caja de respuesta y puede editar etiquetas y prioridad", async () => {
    const user = userEvent.setup();
    renderAll(adminUser(), baseTicket);
    expect(replyBox()).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cambiar" }));
    expect(screen.getByRole("button", { name: "Guardar Cambios" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Alta/ })).toBeEnabled();
    expect(screen.getByRole("combobox", { name: /Añadir etiqueta/ })).toBeInTheDocument();
  });

  it("un admin con otro id no puede entrar en edición de prioridad y etiquetas", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderAll(adminUser({ id: 21 }), baseTicket);
    await user.click(screen.getByRole("button", { name: "Cambiar" }));
    expect(screen.queryByRole("button", { name: "Guardar Cambios" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Alta/ })).toBeDisabled();
    expect(screen.queryByRole("combobox", { name: /Añadir etiqueta/ })).not.toBeInTheDocument();
  });

  it("un admin sin id no puede editar ni reasignar el ticket", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const noIds = { ...baseTicket, assignedToId: undefined };
    renderAll(adminUser({ id: undefined }), noIds);
    expect(screen.queryByText("ASIGNAR ADMINISTRADOR")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cambiar" }));
    expect(screen.queryByRole("button", { name: "Guardar Cambios" })).not.toBeInTheDocument();
  });

  it("el admin asignado (mismo id) puede abrir el cierre del ticket", async () => {
    const user = userEvent.setup();
    renderAll(adminUser(), baseTicket);
    await user.click(screen.getByRole("button", { name: "Cerrar ticket" }));
    expect(screen.queryByText(/Solo el administrador asignado/)).not.toBeInTheDocument();
  });

  it("un admin con el mismo nombre que el asignado pero otro id no obtiene acciones", async () => {
    const user = userEvent.setup();
    renderAll(adminUser({ id: 21 }), baseTicket);
    expect(replyBox()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar ticket" }));
    expect(await screen.findByText(/Solo el administrador asignado/)).toBeInTheDocument();
  });

  it("un empleado sin id no obtiene acciones aunque el ticket tampoco tenga ids", () => {
    const noIds = { ...closedTicket, createdById: undefined, assignedToId: undefined };
    renderAll(employee({ id: undefined }), noIds);
    expect(screen.queryByPlaceholderText("Conversación finalizada")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reabrir mi ticket" })).not.toBeInTheDocument();
  });

  it("un admin sin id no obtiene acciones aunque el ticket tampoco tenga ids", async () => {
    const user = userEvent.setup();
    const noIds = { ...baseTicket, createdById: undefined, assignedToId: undefined };
    renderAll(adminUser({ id: undefined }), noIds);
    expect(replyBox()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar ticket" }));
    expect(await screen.findByText(/Solo el administrador asignado/)).toBeInTheDocument();
  });

  it("con assignedToId null ningún admin obtiene acciones de asignado", async () => {
    const user = userEvent.setup();
    const unassigned = { ...baseTicket, assignedToId: null, assignedToName: null };
    renderAll(adminUser({ id: null }), unassigned);
    expect(replyBox()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar ticket" }));
    expect(await screen.findByText(/Solo el administrador asignado/)).toBeInTheDocument();
  });

  it("cambiar solo el id o el nombre de una etiqueta no cambia los botones", () => {
    const labelled = (id, name) => ({ ...baseTicket, labels: [{ id, name, color: "#fff" }] });
    const snapshot = () => screen.getAllByRole("button").map((b) => [b.textContent, b.disabled]);
    const { unmount } = renderAll(adminUser(), labelled(1, "Bug"));
    const before = snapshot();
    unmount();
    renderAll(adminUser(), labelled(99, "Otra"));
    expect(snapshot()).toEqual(before);
  });
});

describe("AssignAdminPanel preselecciona por id", () => {
  const renderPanel = (ticket) =>
    render(
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <AssignAdminPanel ticket={ticket} onRefresh={vi.fn()} />
        </SnackbarProvider>
      </ThemeProvider>
    );

  beforeEach(() => {
    vi.clearAllMocks();
    userService.getAllAdmins.mockResolvedValue([
      { id: 1, name: "Sam" },
      { id: 2, name: "Sam" },
    ]);
  });

  it("distingue a dos admins con el mismo nombre", async () => {
    const user = userEvent.setup();
    renderPanel({ ...baseTicket, assignedToId: 2, assignedToName: "Sam" });
    const select = await screen.findByRole("combobox");
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled());
    await user.click(select);
    const options = screen.getAllByRole("option");
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    expect(options[0]).not.toHaveAttribute("aria-selected", "true");
  });

  it("con assignedToId null no preselecciona nada", async () => {
    renderPanel({ ...baseTicket, assignedToId: null, assignedToName: "Sam" });
    await screen.findByRole("combobox");
    await waitFor(() => expect(userService.getAllAdmins).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
  });
});
