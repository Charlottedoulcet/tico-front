import React, { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, createMemoryRouter, RouterProvider } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import { SnackbarProvider } from "notistack";
import theme from "../styles/theme.js";

vi.mock("../services/notificationService", () => ({
  notificationService: {
    getPaginatedNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  },
}));
vi.mock("../services/ticketService", () => ({
  createTicket: vi.fn(),
  ticketService: { changePriority: vi.fn(), assignLabels: vi.fn(), removeLabel: vi.fn(), assignAdmin: vi.fn() },
}));
vi.mock("../services/labelService", () => ({
  labelService: { getActiveLabels: vi.fn() },
}));
vi.mock("../services/userService", () => ({
  userService: { getAllAdmins: vi.fn() },
}));
vi.mock("../services/ticketMessageService", () => ({
  ticketMessageService: { createMessage: vi.fn() },
}));
vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ user: { id: 7, roles: ["ROLE_EMPLOYEE"] } }),
}));

import AppModal from "../components/common/AppModal";
import TopBar from "../components/layout/TopBar";
import LabelForm from "../components/labels/LabelForm";
import PriorityAndLabelsPanel from "../components/detailTicket/PriorityAndLabelsPanel";
import CreateTicketForm from "../components/tickets/CreateTicketForm";
import TableToolbar from "../components/common/TableToolbar";
import TicketResponseBox from "../components/detailTicket/TicketResponseBox";
import AssignAdminPanel from "../components/detailTicket/AssignAdminPanel";
import DeactivateUserModal from "../components/users/DeactivateUserModal";
import UserForm from "../components/users/UserForm";
import { notificationService } from "../services/notificationService";
import { labelService } from "../services/labelService";
import { userService } from "../services/userService";

const wrap = (ui) => (
  <ThemeProvider theme={theme}>
    <SnackbarProvider>
      <MemoryRouter>{ui}</MemoryRouter>
    </SnackbarProvider>
  </ThemeProvider>
);

const BUG = { id: 1, name: "Bug", color: "#ff0000", isActive: true };
const FEATURE = { id: 2, name: "Feature", color: "#00ff00", isActive: true };

beforeEach(() => {
  vi.clearAllMocks();
  labelService.getActiveLabels.mockResolvedValue([BUG, FEATURE]);
  userService.getAllAdmins.mockResolvedValue([{ id: 1, name: "Root" }]);
});

describe("AppModal", () => {
  it("AC1: el botón de cerrar tiene nombre y llama a onClose", async () => {
    const onClose = vi.fn();
    render(wrap(<AppModal open onClose={onClose} title="T">x</AppModal>));
    await userEvent.click(screen.getByRole("button", { name: /cerrar/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("TopBar", () => {
  it("AC2: el botón de notificaciones incluye el recuento de no leídas", async () => {
    notificationService.getPaginatedNotifications.mockResolvedValue({ totalUnread: 3, content: [] });
    render(wrap(<TopBar breadcrumbs={["Inicio"]} />));
    expect(await screen.findByRole("button", { name: /notificaciones.*3/i })).toBeInTheDocument();
  });

  it("AC2: sin no leídas el nombre no lleva número", async () => {
    notificationService.getPaginatedNotifications.mockResolvedValue({ totalUnread: 0, content: [] });
    render(wrap(<TopBar breadcrumbs={["Inicio"]} />));
    const btn = await screen.findByRole("button", { name: /notificaciones/i });
    expect(btn).toHaveAccessibleName(/^[^\d]*$/);
  });
});

describe("LabelForm", () => {
  const Harness = ({ error }) => {
    const [name, setName] = useState("");
    const [color, setColor] = useState("#aabbcc");
    return <LabelForm name={name} setName={setName} color={color} setColor={setColor} error={error} />;
  };

  it("AC3: el swatch es un botón real con el color en su nombre", () => {
    render(wrap(<Harness />));
    const swatch = screen.getByRole("button", { name: /color/i });
    expect(swatch.tagName).toBe("BUTTON");
    expect(swatch).toHaveAccessibleName(/#AABBCC/i);
  });

  it.each([["{Enter}"], [" "]])("AC4: se abre con %j, el picker tiene nombre, Escape devuelve el foco", async (key) => {
    const user = userEvent.setup();
    render(wrap(<Harness />));
    const swatch = screen.getByRole("button", { name: /color/i });
    swatch.focus();
    await user.keyboard(key);
    expect(await screen.findByLabelText("Selector de color de etiqueta")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByLabelText("Selector de color de etiqueta")).not.toBeInTheDocument());
    expect(swatch).toHaveFocus();
  });

  it("AC5/AC13: el campo nombre se encuentra por rol y nombre", () => {
    render(wrap(<Harness error="Obligatorio" />));
    const field = screen.getByRole("textbox", { name: "Nombre de la etiqueta" });
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription("Obligatorio");
  });
});

describe("PriorityAndLabelsPanel", () => {
  const ticket = { id: 10, priority: "MEDIUM", version: 5, labels: [BUG] };
  const renderPanel = () => {
    const router = createMemoryRouter(
      [{ path: "/", element: <PriorityAndLabelsPanel ticket={ticket} isAssignedToMe isClosed={false} onRefresh={vi.fn()} /> }],
      { initialEntries: ["/"] }
    );
    render(
      <ThemeProvider theme={theme}>
        <SnackbarProvider><RouterProvider router={router} /></SnackbarProvider>
      </ThemeProvider>
    );
  };

  it("AC6: chips con borrar nombrado, select, radiogroup y radios con nombre", async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Cambiar" }));
    expect(screen.getByRole("button", { name: /quitar etiqueta bug/i })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /añadir etiqueta/i })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup")).toHaveAccessibleName(/prioridad/i);
    expect(screen.getByRole("radio", { name: /media/i })).toBeInTheDocument();
  });

  it("AC13: si fallan las etiquetas, el select las describe con el error de carga", async () => {
    labelService.getActiveLabels.mockRejectedValue(new Error("x"));
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Cambiar" }));
    expect(await screen.findByText(/no se han podido cargar las etiquetas/i)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /añadir etiqueta/i })).toHaveAccessibleDescription(/no se han podido cargar las etiquetas/i);
  });
});

describe("CreateTicketForm", () => {
  it("AC7: campos por rol y nombre, label enfoca el control, chip con nombre", async () => {
    const user = userEvent.setup();
    render(wrap(<CreateTicketForm />));
    await waitFor(() => expect(labelService.getActiveLabels).toHaveBeenCalled());
    expect(screen.getByRole("textbox", { name: /título del problema/i })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /descripción detallada/i })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /etiqueta/i })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /prioridad/i })).toBeInTheDocument();

    await user.click(screen.getByText(/título del problema/i));
    expect(screen.getByRole("textbox", { name: /título del problema/i })).toHaveFocus();

    await user.click(screen.getByRole("combobox", { name: /etiqueta/i }));
    await user.click(await screen.findByRole("option", { name: /bug/i }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: /quitar etiqueta bug/i })).toBeInTheDocument();
  });

  it("AC13: con error el campo conserva nombre y enlaza el error", async () => {
    const user = userEvent.setup();
    render(wrap(<CreateTicketForm />));
    await user.click(screen.getByRole("button", { name: /enviar ticket/i }));
    const title = screen.getByRole("textbox", { name: /título del problema/i });
    expect(title).toHaveAccessibleDescription(/entre 5 y 100/i);
    expect(screen.getByRole("combobox", { name: /etiqueta/i })).toHaveAccessibleDescription(/al menos una etiqueta/i);
    expect(screen.getByRole("combobox", { name: /prioridad/i })).toHaveAccessibleDescription(/seleccionar prioridad/i);
  });

  it("AC13: si fallan las etiquetas, el select las describe con el error de carga", async () => {
    labelService.getActiveLabels.mockRejectedValue(new Error("x"));
    render(wrap(<CreateTicketForm />));
    expect(await screen.findByText(/no se han podido cargar las etiquetas/i)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /etiqueta/i })).toHaveAccessibleDescription(/no se han podido cargar las etiquetas/i);
  });
});

describe("TableToolbar", () => {
  it("AC8: búsqueda y orden con nombre; searchLabel opcional", () => {
    const props = {
      title: "Usuarios", showFilter: true, onSearchChange: vi.fn(), onSortChange: vi.fn(),
      searchPlaceholder: "Buscar usuario...", sortLabel: "Ordenar por",
      sortOptions: [{ value: "a", label: "A" }],
    };
    const { unmount } = render(wrap(<TableToolbar {...props} />));
    expect(screen.getByRole("textbox", { name: "Buscar usuario..." })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Ordenar por" })).toBeInTheDocument();
    unmount();
    render(wrap(<TableToolbar {...props} searchLabel="Buscar en usuarios" />));
    expect(screen.getByRole("textbox", { name: "Buscar en usuarios" })).toBeInTheDocument();
  });
});

describe("TicketResponseBox", () => {
  it.each([["OPEN"], ["CLOSED"]])("AC9: la respuesta tiene nombre con estado %s", (status) => {
    render(wrap(<TicketResponseBox ticket={{ id: 1, status, createdById: 7 }} />));
    expect(screen.getByRole("textbox", { name: /.+/ })).toBeInTheDocument();
  });
});

describe("AssignAdminPanel", () => {
  it("AC10: el select de admin tiene nombre", async () => {
    render(wrap(<AssignAdminPanel ticket={{ id: 1, assignedToId: 1 }} />));
    expect(await screen.findByRole("combobox", { name: /administrador/i })).toBeInTheDocument();
  });

  it("AC10: con adminsError sigue teniendo nombre", async () => {
    userService.getAllAdmins.mockRejectedValue(new Error("x"));
    render(wrap(<AssignAdminPanel ticket={{ id: 1 }} />));
    expect(await screen.findByText(/no se han podido cargar los administradores/i)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /administrador/i })).toHaveAccessibleDescription(/no se han podido/i);
  });
});

describe("DeactivateUserModal", () => {
  const modal = (user) =>
    render(wrap(<DeactivateUserModal open onClose={vi.fn()} onDeactivate={vi.fn()} user={user} />));

  it("AC11: admin con tickets: el email tiene nombre", () => {
    modal({ id: 1, name: "R", email: "r@x.com", roles: ["ROLE_ADMIN"], openTickets: 2 });
    expect(screen.getByRole("textbox", { name: /email del administrador/i })).toBeInTheDocument();
  });

  it("AC13: el error de reasignación describe el campo de email", async () => {
    modal({ id: 1, name: "R", email: "r@x.com", roles: ["ROLE_ADMIN"], openTickets: 2 });
    await userEvent.click(screen.getByRole("button", { name: /reasignar y desactivar/i }));
    expect(screen.getByRole("textbox", { name: /email del administrador/i })).toHaveAccessibleDescription(/introduce el email/i);
  });

  it("AC13: el error de reasignación describe el campo de email del propietario", async () => {
    modal({ id: 2, name: "E", email: "e@x.com", roles: ["ROLE_EMPLOYEE"], openTickets: 2 });
    await userEvent.click(screen.getByRole("checkbox", { name: /reasignar la propiedad/i }));
    await userEvent.click(screen.getByRole("button", { name: /reasignar y desactivar/i }));
    expect(screen.getByRole("textbox", { name: /email del nuevo propietario/i })).toHaveAccessibleDescription(/introduce el email/i);
  });

  it("AC11: empleado: checkbox y email del propietario con nombre", async () => {
    modal({ id: 2, name: "E", email: "e@x.com", roles: ["ROLE_EMPLOYEE"], openTickets: 2 });
    await userEvent.click(screen.getByRole("checkbox", { name: /reasignar la propiedad/i }));
    expect(screen.getByRole("textbox", { name: /email del nuevo propietario/i })).toBeInTheDocument();
  });
});

describe("UserForm", () => {
  it("AC12: sin regresión", () => {
    render(wrap(<UserForm formData={{ name: "", email: "", role: "", isActive: true }} onChange={vi.fn()} />));
    expect(screen.getByRole("textbox", { name: "Nombre" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Email" })).toBeInTheDocument();
  });
});
