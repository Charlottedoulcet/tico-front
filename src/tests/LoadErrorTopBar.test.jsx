import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import TopBar from "../components/layout/TopBar.jsx";

vi.mock("../services/notificationService", () => ({
  notificationService: {
    getPaginatedNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  },
}));

import { notificationService } from "../services/notificationService";

const MESSAGE = "No se han podido cargar los datos.";

const renderTopBar = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <TopBar breadcrumbs={["Inicio"]} />
      </MemoryRouter>
    </ThemeProvider>
  );

describe("TopBar: error al cargar notificaciones", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra el error con Reintentar y no el texto de vacío; reintentar las carga", async () => {
    const user = userEvent.setup();
    notificationService.getPaginatedNotifications.mockRejectedValueOnce({ message: "boom" });
    notificationService.getPaginatedNotifications.mockResolvedValue({
      totalUnread: 1,
      content: [{ id: 1, ticketId: 5, content: "Notificación real", read: false, createdAt: "2025-01-01T10:00:00Z" }],
    });
    renderTopBar();

    await user.click(screen.getByRole("button"));
    const menu = await screen.findByRole("menu");

    expect(await within(menu).findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(within(menu).getByText(MESSAGE)).toBeInTheDocument();
    expect(within(menu).queryByText("No hay notificaciones sin leer")).not.toBeInTheDocument();
    expect(within(menu).queryByText("— Estás al día —")).not.toBeInTheDocument();

    await user.click(within(menu).getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Notificación real")).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    expect(notificationService.getPaginatedNotifications).toHaveBeenCalledTimes(2);
  });

  it("sin errores y sin notificaciones sigue mostrando 'No hay notificaciones sin leer'", async () => {
    const user = userEvent.setup();
    notificationService.getPaginatedNotifications.mockResolvedValue({ totalUnread: 0, content: [] });
    renderTopBar();

    await user.click(screen.getByRole("button"));

    expect(await screen.findByText("No hay notificaciones sin leer")).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });
});
