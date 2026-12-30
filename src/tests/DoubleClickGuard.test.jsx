import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import { SnackbarProvider } from "notistack";
import theme from "../styles/theme.js";
import { useLabels } from "../hooks/useLabels.js";
import CreateLabelModal from "../components/labels/CreateLabelModal.jsx";
import EditLabelModal from "../components/labels/EditLabelModal.jsx";
import LabelActionsCell from "../components/labels/LabelActionsCell.jsx";
import LabelCardMobile from "../components/labels/LabelCardMobile.jsx";
import DeactivateUserModal from "../components/users/DeactivateUserModal.jsx";
import StatusActionsPanel from "../components/detailTicket/StatusActionsPanel.jsx";

vi.mock("../services/labelService", () => {
  const labelService = {
    getAllLabels: vi.fn(),
    createLabel: vi.fn(),
    updateLabel: vi.fn(),
    activateLabel: vi.fn(),
    deactivateLabel: vi.fn(),
  };
  return { labelService };
});
vi.mock("../services/ticketService", () => ({
  reopenTicket: vi.fn(),
  closeTicket: vi.fn(),
}));

vi.mock("react-colorful", () => ({
  HexColorPicker: ({ onChange }) => (
    <button type="button" onClick={() => onChange("#123456")}>Elegir color de prueba</button>
  ),
}));

import { labelService } from "../services/labelService";
import { reopenTicket } from "../services/ticketService";

const slow = (value) => new Promise((resolve) => setTimeout(() => resolve(value), 80));
const slowFail = (message) =>
  new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error(message), { friendlyMessage: message })), 80));

const wrap = (ui) => (
  <ThemeProvider theme={theme}>
    <SnackbarProvider>{ui}</SnackbarProvider>
  </ThemeProvider>
);

const inactive = { id: 5, name: "Vieja", color: "#00ff00", active: false, activeTickets: 0, closedTickets: 1 };
const active = { id: 6, name: "Nueva", color: "#0000ff", active: true, activeTickets: 0, closedTickets: 1 };

const CreateHarness = () => {
  const { createLabel } = useLabels();
  return <CreateLabelModal open onClose={vi.fn()} onCreate={createLabel} />;
};
const EditHarness = () => {
  const { editLabel } = useLabels();
  return <EditLabelModal open onClose={vi.fn()} label={active} onEdit={editLabel} />;
};
const CellHarness = ({ label, mobile }) => {
  const { toggleLabel } = useLabels();
  return mobile
    ? <LabelCardMobile label={label} isInactiveVariant={!label.active} onToggle={toggleLabel} />
    : <LabelActionsCell label={label} isInactiveVariant={!label.active} onToggle={toggleLabel} />;
};

beforeEach(() => {
  vi.clearAllMocks();
  labelService.getAllLabels.mockResolvedValue([]);
});

describe("Create label double click", () => {
  it("sends one request, disables the button and shows one snackbar (AC1)", async () => {
    labelService.createLabel.mockImplementation(() => slow({}));
    const user = userEvent.setup();
    render(wrap(<CreateHarness />));
    await user.type(screen.getByLabelText("Nombre de la etiqueta"), "Urgente");
    const btn = screen.getByRole("button", { name: "Guardar Etiqueta" });
    await user.dblClick(btn);
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    await screen.findByText("Etiqueta creada correctamente");
    expect(labelService.createLabel).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText("Etiqueta creada correctamente")).toHaveLength(1);
  });

  it("after a failure keeps the form, shows the error and allows retry (AC7, AC8)", async () => {
    labelService.createLabel.mockImplementationOnce(() => slowFail("Nombre duplicado")).mockResolvedValue({});
    const user = userEvent.setup();
    render(wrap(<CreateHarness />));
    await user.type(screen.getByLabelText("Nombre de la etiqueta"), "Urgente");
    await user.click(screen.getByRole("button", { name: /Elegir color de etiqueta/ }));
    await user.click(screen.getByRole("button", { name: "Elegir color de prueba" }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Elegir color de prueba" })).not.toBeInTheDocument());
    const btn = screen.getByRole("button", { name: "Guardar Etiqueta" });
    await user.dblClick(btn);
    await screen.findByText("Nombre duplicado");
    expect(labelService.createLabel).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Nombre de la etiqueta")).toHaveValue("Urgente");
    expect(screen.getByText("#123456")).toBeInTheDocument();
    await waitFor(() => expect(btn).toBeEnabled());
    await user.click(btn);
    await waitFor(() => expect(labelService.createLabel).toHaveBeenCalledTimes(2));
  });
});

describe("Edit label double click", () => {
  it("sends one request and disables the button (AC2)", async () => {
    labelService.updateLabel.mockImplementation(() => slow({}));
    const user = userEvent.setup();
    render(wrap(<EditHarness />));
    const btn = screen.getByRole("button", { name: "Guardar Cambios" });
    await user.dblClick(btn);
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    await screen.findByText("Etiqueta actualizada");
    expect(labelService.updateLabel).toHaveBeenCalledTimes(1);
  });

  it("after a failure keeps the form, shows the error and allows retry (AC7, AC8)", async () => {
    labelService.updateLabel.mockImplementationOnce(() => slowFail("Nombre duplicado")).mockResolvedValue({});
    const user = userEvent.setup();
    render(wrap(<EditHarness />));
    await user.click(screen.getByRole("button", { name: /Elegir color de etiqueta/ }));
    await user.click(screen.getByRole("button", { name: "Elegir color de prueba" }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Elegir color de prueba" })).not.toBeInTheDocument());
    const btn = screen.getByRole("button", { name: "Guardar Cambios" });
    await user.dblClick(btn);
    await screen.findByText("Nombre duplicado");
    expect(screen.getByLabelText("Nombre de la etiqueta")).toHaveValue("Nueva");
    expect(screen.getByText("#123456")).toBeInTheDocument();
    await waitFor(() => expect(btn).toBeEnabled());
    await user.click(btn);
    await waitFor(() => expect(labelService.updateLabel).toHaveBeenCalledTimes(2));
  });
});

describe.each([["table cell", false], ["mobile card", true]])("Activate label double click in %s", (_n, mobile) => {
  it("calls activateLabel once, one message, disabled meanwhile (AC3, AC4)", async () => {
    labelService.activateLabel.mockImplementation(() => slow({}));
    const user = userEvent.setup();
    render(wrap(<CellHarness label={inactive} mobile={mobile} />));
    const btn = screen.getByRole("button", { name: "ACTIVAR" });
    await user.dblClick(btn);
    expect(btn).toBeDisabled();
    await screen.findByText("Etiqueta activada");
    expect(labelService.activateLabel).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText("Etiqueta activada")).toHaveLength(1);
  });

  it("can be used again after an error (AC7)", async () => {
    labelService.activateLabel.mockImplementationOnce(() => slowFail("Fallo al activar")).mockResolvedValue({});
    const user = userEvent.setup();
    render(wrap(<CellHarness label={inactive} mobile={mobile} />));
    const btn = screen.getByRole("button", { name: "ACTIVAR" });
    await user.dblClick(btn);
    await screen.findByText("Fallo al activar");
    await waitFor(() => expect(btn).toBeEnabled());
    await user.click(btn);
    await waitFor(() => expect(labelService.activateLabel).toHaveBeenCalledTimes(2));
  });
});

describe("Deactivate label double click", () => {
  it("calls deactivateLabel once", async () => {
    labelService.deactivateLabel.mockImplementation(() => slow({}));
    const user = userEvent.setup();
    render(wrap(<CellHarness label={active} />));
    const btn = screen.getByRole("button", { name: "DESACTIVAR" });
    await user.dblClick(btn);
    expect(btn).toBeDisabled();
    await screen.findByText("Etiqueta desactivada");
    expect(labelService.deactivateLabel).toHaveBeenCalledTimes(1);
  });
});

describe("Reasignar y desactivar double click", () => {
  const admin = { id: 3, name: "Root", email: "root@x.com", roles: ["ROLE_ADMIN"], isActive: true, openTickets: 1 };
  const renderModal = (onDeactivate) =>
    render(wrap(<DeactivateUserModal open onClose={vi.fn()} user={admin} onDeactivate={onDeactivate} />));

  it("calls onDeactivate once and disables the button (AC5)", async () => {
    const onDeactivate = vi.fn(() => slow());
    const user = userEvent.setup();
    renderModal(onDeactivate);
    await user.type(screen.getByLabelText("Email del administrador que recibirá los tickets"), "otro@x.com");
    const btn = screen.getByRole("button", { name: "Reasignar y desactivar" });
    await user.dblClick(btn);
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    await waitFor(() => expect(onDeactivate).toHaveBeenCalledTimes(1));
    expect(onDeactivate).toHaveBeenCalledWith(3, "otro@x.com");
  });

  it("can be used again after an error (AC7)", async () => {
    const onDeactivate = vi.fn().mockImplementationOnce(() => slowFail("x")).mockImplementation(() => slow());
    const user = userEvent.setup();
    renderModal(onDeactivate);
    await user.type(screen.getByLabelText("Email del administrador que recibirá los tickets"), "otro@x.com");
    const btn = screen.getByRole("button", { name: "Reasignar y desactivar" });
    await user.dblClick(btn);
    await waitFor(() => expect(btn).toBeEnabled());
    expect(onDeactivate).toHaveBeenCalledTimes(1);
    await user.click(btn);
    await waitFor(() => expect(onDeactivate).toHaveBeenCalledTimes(2));
  });
});

describe("Reopen ticket Confirmar double click", () => {
  const ticket = { id: 9, version: 2, status: "CLOSED", assignedToName: "Admin" };
  const renderPanel = () =>
    render(wrap(<StatusActionsPanel ticket={ticket} isAdmin isAssignedToMe onRefresh={vi.fn()} />));

  it("calls reopenTicket once and shows one snackbar (AC6)", async () => {
    reopenTicket.mockImplementation(() => slow({}));
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Reabrir Ticket" }));
    await user.dblClick(await screen.findByRole("button", { name: "Confirmar" }));
    await screen.findByText("Ticket reabierto con éxito");
    expect(reopenTicket).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText("Ticket reabierto con éxito")).toHaveLength(1);
  });

  it("can be retried after an error (AC7)", async () => {
    reopenTicket.mockImplementationOnce(() => slowFail("Fallo al reabrir")).mockImplementation(() => slow({}));
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByRole("button", { name: "Reabrir Ticket" }));
    await user.dblClick(await screen.findByRole("button", { name: "Confirmar" }));
    await screen.findByText("Fallo al reabrir");
    expect(reopenTicket).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Confirmar" })).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Reabrir Ticket" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(reopenTicket).toHaveBeenCalledTimes(2));
  });
});
