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

const notif = (id) => ({
  id, ticketId: 5, content: `Notificación ${id}`, read: false, createdAt: "2025-01-01T10:00:00Z",
});

const renderTopBar = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <TopBar breadcrumbs={["Inicio"]} />
      </MemoryRouter>
    </ThemeProvider>
  );

const NAME = "Marcar todo como leído";
// The menu is modal, so the bell is aria-hidden while it is open.
const bell = () => screen.getByRole("button", { name: /^Notificaciones/, hidden: true });

const openMenu = async (user, label = "Notificaciones, 2 sin leer") => {
  await user.click(await screen.findByRole("button", { name: label }));
  return screen.findByRole("menu");
};

// The menu opens on its first item and the button comes before it: Shift+Tab reaches it.
const tabToButton = async (user) => {
  const btn = screen.getByRole("button", { name: NAME });
  for (let i = 0; i < 3 && document.activeElement !== btn; i++) await user.tab({ shift: true });
  return btn;
};

// Unread items render bold (700), read ones regular (400).
const weights = (menu) =>
  within(menu).getAllByRole("menuitem").map((item) => getComputedStyle(within(item).getByText(/^Notificación \d/)).fontWeight);

describe("TopBar: Marcar todo como leído con teclado", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationService.getPaginatedNotifications.mockResolvedValue({
      totalUnread: 2,
      content: [notif(1), notif(2)],
    });
    notificationService.markAllAsRead.mockResolvedValue({});
  });

  it("es un botón en el menú abierto y se alcanza con Tab", async () => {
    const user = userEvent.setup();
    renderTopBar();
    await openMenu(user);
    expect(screen.getByRole("button", { name: NAME })).toBeInTheDocument();
    const btn = await tabToButton(user);
    expect(btn).toHaveFocus();
  });

  it.each([
    ["Enter", "{Enter}"],
    ["Espacio", " "],
  ])("con %s marca todo como leído", async (_, key) => {
    const user = userEvent.setup();
    renderTopBar();
    const menu = await openMenu(user);
    const btn = await tabToButton(user);
    expect(btn).toHaveFocus();

    await user.keyboard(key);

    expect(notificationService.markAllAsRead).toHaveBeenCalledTimes(1);
    expect(bell()).toHaveAccessibleName("Notificaciones");
    expect(screen.queryByRole("button", { name: NAME })).not.toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(2);
    expect(weights(menu)).toEqual(["400", "400"]);
  });

  it("si falla, restaura el contador y muestra el error", async () => {
    const user = userEvent.setup();
    notificationService.markAllAsRead.mockRejectedValue(new Error("boom"));
    renderTopBar();
    const menu = await openMenu(user);
    expect(weights(menu)).toEqual(["700", "700"]);
    await tabToButton(user);

    await user.keyboard("{Enter}");

    expect(await screen.findByText("Error del servidor. No se han podido marcar.")).toBeInTheDocument();
    expect(bell()).toHaveAccessibleName("Notificaciones, 2 sin leer");
    expect(weights(menu)).toEqual(["700", "700"]);
  });

  it("sin no leídas no se muestra el botón", async () => {
    const user = userEvent.setup();
    notificationService.getPaginatedNotifications.mockResolvedValue({ totalUnread: 0, content: [] });
    renderTopBar();
    await openMenu(user, "Notificaciones");
    expect(screen.queryByRole("button", { name: NAME })).not.toBeInTheDocument();
  });

  it("al enfocarlo con teclado muestra un indicador de foco visible", async () => {
    const user = userEvent.setup();
    renderTopBar();
    await openMenu(user);
    const btn = await tabToButton(user);
    expect(btn).toHaveFocus();
    // jsdom cannot evaluate :focus-visible, so read the rule that applies to the button.
    const rule = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .find((r) => r.selectorText?.includes(":focus-visible") && btn.matches(r.selectorText.replace(/:focus-visible/g, "")));
    expect(rule).toBeTruthy();
    expect(rule.style.outline).toMatch(/^2px solid/);
  });
});
