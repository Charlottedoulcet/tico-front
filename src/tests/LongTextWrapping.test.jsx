import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { SnackbarProvider } from "notistack";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import TicketTable from "../components/myTickets/TicketTable.jsx";
import TicketCardMobile from "../components/myTickets/TicketCardMobile.jsx";
import PageHeader from "../components/common/PageHeader.jsx";
import TicketDescription from "../components/detailTicket/TicketDescription.jsx";
import TicketClosingMessage from "../components/detailTicket/TicketClosingMessage.jsx";
import TicketHistory from "../components/detailTicket/TicketHistory.jsx";
import TopBar from "../components/layout/TopBar.jsx";

vi.mock("../services/ticketMessageService", () => ({
  ticketMessageService: { getMessagesByTicketId: vi.fn() },
}));
vi.mock("../services/notificationService", () => ({
  notificationService: {
    getPaginatedNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  },
}));

import { ticketMessageService } from "../services/ticketMessageService";
import { notificationService } from "../services/notificationService";

const TITLE = "T".repeat(100);
const DESC = "d".repeat(500);
const MSG = "m".repeat(500);
const NOTIF = "n".repeat(500);
const EMPLOYEE = "E".repeat(60);
const ASSIGNEE = "A".repeat(60);
const AUTHOR = "U".repeat(60);
const CRUMB = "C".repeat(120);

const wrap = (ui) =>
  render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );

const style = (el) => getComputedStyle(el);
// jsdom does not inherit overflow-wrap: accept the rule on the element or on an ancestor up to `limit`.
const wraps = (el, limit) => {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (style(n).overflowWrap === "anywhere") return true;
    if (n === limit) break;
  }
  return false;
};

const ticket = {
  id: 9, title: TITLE, status: "OPEN", priority: "HIGH", labels: [],
  createdAt: "2025-01-01T10:00:00Z", createdByName: EMPLOYEE, assignedToName: ASSIGNEE,
};

describe("Texto largo sin espacios", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ticketMessageService.getMessagesByTicketId.mockResolvedValue([
      { id: 1, content: MSG, authorName: AUTHOR, authorRole: "ROLE_ADMIN", createdAt: "2026-03-05T09:07:00" },
    ]);
    notificationService.getPaginatedNotifications.mockResolvedValue({
      totalUnread: 1,
      content: [{ id: 1, ticketId: 5, content: NOTIF, read: false, createdAt: "2025-01-01T10:00:00Z" }],
    });
  });

  it("la tabla envuelve título y nombres y mantiene el id", () => {
    wrap(<TicketTable title="Todos" tickets={[ticket]} totalElements={1} page={1} variant="all" />);
    const table = screen.getByRole("table");
    const t = within(table);
    for (const text of [TITLE, EMPLOYEE, ASSIGNEE]) {
      expect(wraps(t.getByText(text), t.getByText(text).closest("td"))).toBe(true);
    }
    expect(t.getByText("TIC-9")).toBeInTheDocument();
  });

  it("la tarjeta móvil envuelve título y nombres, y su cabecera puede encoger", () => {
    wrap(<TicketCardMobile ticket={ticket} variant="all" fromPath="/" />);
    const card = screen.getByRole("article");
    const c = within(card);
    expect(wraps(c.getByText(TITLE), card)).toBe(true);
    expect(wraps(c.getByText(EMPLOYEE), card)).toBe(true);
    expect(wraps(c.getByText(ASSIGNEE), card)).toBe(true);
    expect(style(c.getByText("TIC-9").parentElement).minWidth).toBe("0px");
  });

  it("PageHeader envuelve título y subtítulo y su caja de texto puede encoger", () => {
    wrap(<PageHeader title={TITLE} subtitle={`Asignado a ${ASSIGNEE}`} />);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(wraps(h1, h1.parentElement)).toBe(true);
    expect(wraps(screen.getByText(`Asignado a ${ASSIGNEE}`), h1.parentElement)).toBe(true);
    expect(style(h1.parentElement).minWidth).toBe("0px");
  });

  it("la descripción y el mensaje de cierre envuelven", () => {
    wrap(
      <>
        <TicketDescription description={DESC} createdAt="2025-01-01T10:00:00Z" />
        <TicketClosingMessage closingMessage={MSG} />
      </>
    );
    expect(wraps(screen.getByText(DESC))).toBe(true);
    expect(wraps(screen.getByText(MSG))).toBe(true);
  });

  it("el historial envuelve mensaje y autor, y la fila del autor puede encoger", async () => {
    wrap(<TicketHistory ticketId={1} refreshTrigger={0} />);
    const content = await screen.findByText(MSG);
    expect(wraps(content)).toBe(true);
    const author = screen.getByText(AUTHOR);
    expect(wraps(author)).toBe(true);
    expect(style(author.parentElement).minWidth).toBe("0px");
  });

  it("la barra superior deja encoger las migas y mantiene la campana", async () => {
    wrap(<TopBar breadcrumbs={[{ label: CRUMB }]} />);
    const crumbs = screen.getByRole("navigation", { name: "breadcrumb" });
    expect(style(crumbs).minWidth).toBe("0px");
    expect(wraps(screen.getByText(CRUMB), crumbs)).toBe(true);
    const bell = await screen.findByRole("button", { name: "Notificaciones, 1 sin leer" });
    expect(style(bell.parentElement).flexShrink).toBe("0");
  });

  it.each([["Enter", "{Enter}"], ["Space", " "]])("la campana con miga larga se abre con %s y conserva su nombre", async (_, key) => {
    const user = userEvent.setup();
    wrap(<TopBar breadcrumbs={[{ label: CRUMB }]} />);
    const bell = await screen.findByRole("button", { name: "Notificaciones, 1 sin leer" });
    await user.tab();
    expect(bell).toHaveFocus();
    await user.keyboard(key);
    expect(await screen.findByRole("menu")).toBeInTheDocument();
  });

  it("el menú de notificaciones se limita al viewport y envuelve el texto con 2 líneas", async () => {
    const user = userEvent.setup();
    wrap(<TopBar breadcrumbs={[{ label: "Inicio" }]} />);
    await user.click(await screen.findByRole("button", { name: "Notificaciones, 1 sin leer" }));
    const menu = await screen.findByRole("menu");
    const paper = menu.closest(".MuiPaper-root");
    expect(style(paper).maxWidth).toContain("100vw");
    const text = within(menu).getByText(NOTIF);
    expect(wraps(text)).toBe(true);
    expect(style(text.parentElement).minWidth).toBe("0px");
    expect(style(text).getPropertyValue("-webkit-line-clamp")).toBe("2");
  });
});
