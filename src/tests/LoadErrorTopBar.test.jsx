import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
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

  it("si falla una página posterior, no pide más páginas y reintentar pide la misma página", async () => {
    const user = userEvent.setup();
    const firstPage = Array.from({ length: 10 }, (_, i) => ({
      id: i + 1, ticketId: 5, content: `Notificación ${i}`, read: false, createdAt: "2025-01-01T10:00:00Z",
    }));
    let failPage1 = true;
    notificationService.getPaginatedNotifications.mockImplementation(async (page) => {
      if (page === 0) return { totalUnread: 10, content: firstPage };
      if (page === 1 && failPage1) throw { message: "boom" };
      return { totalUnread: 10, content: [{ id: 99, ticketId: 5, content: "Notificación de la página 1", read: false, createdAt: "2025-01-01T10:00:00Z" }] };
    });
    const pagesRequested = () => notificationService.getPaginatedNotifications.mock.calls.map(([page]) => page);
    renderTopBar();

    await user.click(screen.getByRole("button"));
    const menu = await screen.findByRole("menu");
    expect(await within(menu).findByText("Notificación 0")).toBeInTheDocument();

    fireEvent.scroll(menu.parentElement);
    expect(await within(menu).findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(within(menu).getByText("Notificación 0")).toBeInTheDocument();
    expect(pagesRequested()).toEqual([0, 1]);

    // Scrolling again while the error is shown must not request page 2.
    fireEvent.scroll(menu.parentElement);
    expect(pagesRequested()).toEqual([0, 1]);

    failPage1 = false;
    await user.click(within(menu).getByRole("button", { name: "Reintentar" }));
    expect(await within(menu).findByText("Notificación de la página 1")).toBeInTheDocument();
    expect(pagesRequested()).toEqual([0, 1, 1]);
    expect(within(menu).queryByText(MESSAGE)).not.toBeInTheDocument();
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
