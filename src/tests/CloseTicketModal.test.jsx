import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import CloseTicketModal from "../components/modals/CloseTicketModal.jsx";

vi.mock("../services/ticketService", () => ({
  closeTicket: vi.fn(),
}));

import { closeTicket } from "../services/ticketService";

const ticket = { id: 5, emailSubject: "[TICO-5] Asunto", createdByName: "Ana", version: 3 };

const renderModal = () => {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <CloseTicketModal open onClose={onClose} onSuccess={onSuccess} ticket={ticket} />
    </ThemeProvider>
  );
  return { onClose, onSuccess };
};

const field = () => screen.getByRole("textbox", { name: /Mensaje de cierre/ });
const submit = () => screen.getByRole("button", { name: "Cerrar ticket" });

describe("CloseTicketModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    closeTicket.mockResolvedValue({});
  });

  it("al abrir con el campo vacío el botón está deshabilitado y no hay error", () => {
    renderModal();
    expect(submit()).toBeDisabled();
    expect(field()).not.toBeInvalid();
  });

  it("con solo espacios mantiene el botón deshabilitado, muestra el error y no cierra", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderModal();
    await user.type(field(), "   ");

    expect(submit()).toBeDisabled();
    expect(field()).toBeInvalid();
    expect(field()).toHaveAccessibleDescription(/obligatorio/i);
    await user.click(submit());
    expect(closeTicket).not.toHaveBeenCalled();
  });

  it("con un mensaje real habilita el botón, quita el error y llama a closeTicket una vez", async () => {
    const user = userEvent.setup();
    const { onSuccess } = renderModal();
    await user.type(field(), "   ");
    expect(field()).toBeInvalid();
    await user.clear(field());
    await user.type(field(), "Resuelto");

    expect(field()).not.toBeInvalid();
    expect(submit()).toBeEnabled();
    await user.click(submit());

    expect(closeTicket).toHaveBeenCalledTimes(1);
    expect(closeTicket).toHaveBeenCalledWith(5, "Resuelto", 3);
    expect(onSuccess).toHaveBeenCalled();
  });

  it("se puede usar solo con teclado", async () => {
    const user = userEvent.setup();
    renderModal();
    for (let i = 0; i < 4 && document.activeElement !== field(); i++) await user.tab();
    expect(field()).toHaveFocus();
    await user.keyboard("Resuelto");
    for (let i = 0; i < 4 && document.activeElement !== submit(); i++) await user.tab();
    expect(submit()).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(closeTicket).toHaveBeenCalledWith(5, "Resuelto", 3);
  });

  it("si el backend falla muestra el Alert y el modal sigue abierto", async () => {
    const user = userEvent.setup();
    closeTicket.mockRejectedValue({ response: { data: { mensaje: "Fallo del servidor" } } });
    const { onClose, onSuccess } = renderModal();
    await user.type(field(), "Resuelto");
    await user.click(submit());

    expect(await screen.findByRole("alert")).toHaveTextContent("Fallo del servidor");
    expect(onClose).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(field()).toBeInTheDocument();
  });

  it("si el ticket cambió (409) muestra el aviso en el Alert, mantiene el modal abierto y el mensaje escrito", async () => {
    const user = userEvent.setup();
    closeTicket.mockRejectedValue({ response: { status: 409 }, friendlyMessage: "Otro texto" });
    const { onClose, onSuccess } = renderModal();
    await user.type(field(), "Resuelto");
    await user.click(submit());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El ticket ha cambiado. Recárgalo antes de guardar."
    );
    expect(screen.queryByText("Otro texto")).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(field()).toHaveValue("Resuelto");
    expect(submit()).toBeEnabled();
  });
});
