import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import TicketResponseBox from "../components/detailTicket/TicketResponseBox.jsx";

vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ user: { id: 10, roles: ["ROLE_EMPLOYEE"] } }),
}));
vi.mock("../services/ticketMessageService", () => ({
  ticketMessageService: { createMessage: vi.fn() },
}));
const mockEnqueue = vi.fn();
vi.mock("notistack", () => ({
  useSnackbar: () => ({ enqueueSnackbar: mockEnqueue }),
}));

import { ticketMessageService } from "../services/ticketMessageService";

const ticket = { id: 1, status: "OPEN", createdById: 10 };
const box = () => screen.getByRole("textbox", { name: "Respuesta al ticket" });

const setup = () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={theme}>
      <TicketResponseBox ticket={ticket} />
    </ThemeProvider>,
  );
  return user;
};

describe("TicketResponseBox: límite y errores", () => {
  beforeEach(() => vi.clearAllMocks());

  it("muestra el contador 0/2000 y lo actualiza al escribir", async () => {
    const user = setup();
    expect(box()).toHaveAccessibleDescription("0/2000");
    await user.type(box(), "hola");
    expect(box()).toHaveAccessibleDescription("4/2000");
  });

  it("no admite más de 2000 caracteres al pegar ni al escribir", async () => {
    const user = setup();
    await user.click(box());
    await user.paste("a".repeat(2100));
    expect(box()).toHaveValue("a".repeat(2000));
    expect(box()).toHaveAccessibleDescription("2000/2000");

    await user.type(box(), "b");
    expect(box()).toHaveValue("a".repeat(2000));
  });

  it("si la API falla sin mensaje muestra un mensaje de respaldo", async () => {
    ticketMessageService.createMessage.mockRejectedValueOnce({});
    const user = setup();
    await user.type(box(), "hola");
    await user.click(screen.getByRole("button", { name: "Enviar respuesta" }));

    await waitFor(() => expect(mockEnqueue).toHaveBeenCalled());
    const [message, opts] = mockEnqueue.mock.calls[0];
    expect(message).toEqual(expect.stringMatching(/\S/));
    expect(opts).toEqual({ variant: "error" });
  });
});
