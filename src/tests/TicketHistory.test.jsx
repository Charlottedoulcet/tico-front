import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { SnackbarProvider } from "notistack";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import TicketHistory from "../components/detailTicket/TicketHistory.jsx";

vi.mock("../services/ticketMessageService", () => ({
  ticketMessageService: { getMessagesByTicketId: vi.fn() },
}));

import { ticketMessageService } from "../services/ticketMessageService";

describe("TicketHistory fechas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ticketMessageService.getMessagesByTicketId.mockResolvedValue([
      { id: 1, content: "Primero", authorName: "Ana", authorRole: "ROLE_EMPLOYEE", createdAt: "2026-03-05T09:07:00" },
      { id: 2, content: "Segundo", authorName: "Beto", authorRole: "ROLE_ADMIN", createdAt: "2026-11-25T18:45:00" },
    ]);
  });

  it("muestra cada fecha como dd/mm/aaaa HH:mm", async () => {
    render(
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <TicketHistory ticketId={1} refreshTrigger={0} />
        </SnackbarProvider>
      </ThemeProvider>
    );
    expect(await screen.findByText("Primero")).toBeInTheDocument();
    expect(screen.getByText("05/03/2026 09:07")).toBeInTheDocument();
    expect(screen.getByText("25/11/2026 18:45")).toBeInTheDocument();
  });
});
