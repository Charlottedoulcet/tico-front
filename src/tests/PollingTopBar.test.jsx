import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, act } from "@testing-library/react";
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

const navigateMock = vi.fn();
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navigateMock,
}));

import { notificationService } from "../services/notificationService";

const notif = (id, extra = {}) => ({
  id, ticketId: 5, content: `Notificación ${id}`, read: false, createdAt: "2025-01-01T10:00:00Z", ...extra,
});

const renderTopBar = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <TopBar breadcrumbs={["Inicio"]} />
      </MemoryRouter>
    </ThemeProvider>
  );

// The menu is modal, so the bell is aria-hidden while it is open.
const bell = () => screen.getByRole("button", { name: /^Notificaciones/, hidden: true });
const calls = () => notificationService.getPaginatedNotifications.mock.calls.length;

describe("TopBar: actualización periódica de notificaciones", () => {
  let hidden;
  let pollResponse;
  let pollFails;

  const flush = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const setHidden = async (value) => {
    hidden = value;
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    await flush();
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    hidden = false;
    pollFails = false;
    pollResponse = { totalUnread: 2, content: [notif(100), notif(1)] };
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    let first = true;
    notificationService.getPaginatedNotifications.mockImplementation(async () => {
      if (first) { first = false; return { totalUnread: 1, content: [notif(1)] }; }
      if (pollFails) throw { message: "boom" };
      return pollResponse;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    delete document.hidden;
  });

  const openMenu = async () => {
    fireEvent.click(bell());
    await flush();
    return screen.getByRole("menu");
  };

  it("a los 60 s aparece la nueva notificación arriba, sin duplicar la existente, y el contador se actualiza", async () => {
    renderTopBar();
    await flush();
    expect(bell()).toHaveAccessibleName("Notificaciones, 1 sin leer");
    const menu = await openMenu();

    await flush(60000);

    const items = within(menu).getAllByRole("menuitem");
    expect(items[0]).toHaveTextContent("Notificación 100");
    expect(within(menu).getAllByText("Notificación 1")).toHaveLength(1);
    expect(items).toHaveLength(2);
    expect(bell()).toHaveAccessibleName("Notificaciones, 2 sin leer");
  });

  it("con la pestaña oculta no consulta; al volver a ser visible consulta y sigue cada 60 s", async () => {
    renderTopBar();
    await flush();
    await setHidden(true);
    const before = calls();

    await flush(180000);
    expect(calls()).toBe(before);

    await setHidden(false);
    expect(calls()).toBe(before + 1);

    await flush(60000);
    expect(calls()).toBe(before + 2);
  });

  it("con el menú desplazado, añadir arriba ajusta scrollTop para no mover la vista", async () => {
    renderTopBar();
    await flush();
    const menu = await openMenu();
    const paper = menu.parentElement;
    Object.defineProperty(paper, "scrollHeight", {
      configurable: true,
      get: () => paper.querySelectorAll('[role="menuitem"]').length * 100,
    });
    Object.defineProperty(paper, "scrollTop", { configurable: true, writable: true, value: 50 });

    await flush(60000);

    expect(within(menu).getAllByRole("menuitem")).toHaveLength(2);
    expect(paper.scrollTop).toBe(150);
  });

  it("un sondeo fallido no muestra error ni borra la lista ni cambia el contador", async () => {
    renderTopBar();
    await flush();
    const menu = await openMenu();
    pollFails = true;
    const before = calls();

    await flush(60000);

    expect(calls()).toBe(before + 1);
    expect(within(menu).getByText("Notificación 1")).toBeInTheDocument();
    expect(within(menu).queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(within(menu).queryByText("No se han podido cargar los datos.")).not.toBeInTheDocument();
    expect(bell()).toHaveAccessibleName("Notificaciones, 1 sin leer");
  });

  it("al desmontar se detiene el sondeo y se quita el listener", async () => {
    const { unmount } = renderTopBar();
    await flush();
    unmount();
    const before = calls();

    await flush(180000);
    await setHidden(true);
    await setHidden(false);

    expect(calls()).toBe(before);
  });
});

describe("TopBar: cargar más tras marcar como leída", () => {
  it("no se salta ninguna notificación sin leer ni duplica", async () => {
    vi.clearAllMocks();
    const user = userEvent.setup();
    let server = Array.from({ length: 35 }, (_, i) => notif(i + 1));
    notificationService.getPaginatedNotifications.mockImplementation(async (page, size) => ({
      totalUnread: server.length,
      content: server.slice(page * size, page * size + size),
    }));
    notificationService.markAsRead.mockImplementation(async (id) => {
      server = server.filter((n) => n.id !== id);
    });
    renderTopBar();

    fireEvent.click(await screen.findByRole("button", { name: /^Notificaciones/ }));
    let menu = await screen.findByRole("menu");
    expect(await within(menu).findByText("Notificación 10")).toBeInTheDocument();
    fireEvent.scroll(menu.parentElement);
    expect(await within(menu).findByText("Notificación 20")).toBeInTheDocument();
    fireEvent.scroll(menu.parentElement);
    expect(await within(menu).findByText("Notificación 30")).toBeInTheDocument();

    await user.click(within(menu).getByText("Notificación 3"));
    expect(notificationService.markAsRead).toHaveBeenCalledWith(3);
    await user.click(await screen.findByRole("button", { name: /^Notificaciones/ }));
    menu = await screen.findByRole("menu");

    for (let i = 0; i < 3; i++) {
      fireEvent.scroll(menu.parentElement);
      await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    }

    for (let id = 4; id <= 35; id++) {
      expect(within(menu).getAllByText(`Notificación ${id}`)).toHaveLength(1);
    }
    expect(within(menu).queryAllByText("Notificación 3").length).toBeLessThanOrEqual(1);
  });
});

describe("TopBar: notificación ya leída en otro sitio", () => {
  it("un 404 controlado no resta del contador ya correcto", async () => {
    vi.clearAllMocks();
    const user = userEvent.setup();
    notificationService.getPaginatedNotifications.mockResolvedValue({ totalUnread: 2, content: [notif(1), notif(2)] });
    notificationService.markAsRead.mockResolvedValue({ alreadyRead: true });
    renderTopBar();

    await user.click(await screen.findByRole("button", { name: "Notificaciones, 2 sin leer" }));
    await user.click(within(await screen.findByRole("menu")).getByText("Notificación 1"));

    expect(notificationService.markAsRead).toHaveBeenCalledWith(1);
    expect(bell()).toHaveAccessibleName("Notificaciones, 2 sin leer");
  });
});

describe("TopBar: StrictMode", () => {
  it("carga la lista inicial aunque el primer efecto se cancele", async () => {
    vi.clearAllMocks();
    notificationService.getPaginatedNotifications.mockImplementation(
      (page, size, signal) =>
        new Promise((resolve, reject) => {
          setTimeout(() => resolve({ totalUnread: 1, content: [notif(1)] }), 10);
          signal?.addEventListener("abort", () =>
            reject(Object.assign(new Error("canceled"), { name: "CanceledError" }))
          );
        })
    );
    render(
      <React.StrictMode>
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <TopBar breadcrumbs={["Inicio"]} />
          </MemoryRouter>
        </ThemeProvider>
      </React.StrictMode>
    );

    expect(await screen.findByRole("button", { name: "Notificaciones, 1 sin leer" })).toBeInTheDocument();
  });
});
