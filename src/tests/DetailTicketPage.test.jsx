import React from "react";
import { describe, it, expect, vi, beforeEach, beforeAll, afterEach, afterAll } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { render, screen, act, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import { SnackbarProvider } from "notistack";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import DetailTicketPage from "../pages/DetailTicketPage.jsx";

// useBlocker needs a data router; the blocker behaviour is out of scope here.
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useBlocker: () => ({ state: "unblocked" }) };
});

vi.mock("../context/useAuth.js", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/ticketService", () => ({
  ticketService: {
    getTicketById: vi.fn(),
    changePriority: vi.fn(),
    assignLabels: vi.fn(),
    removeLabel: vi.fn(),
    assignAdmin: vi.fn(),
  },
  reopenTicket: vi.fn(),
  closeTicket: vi.fn(),
}));

vi.mock("../services/ticketMessageService", () => ({
  ticketMessageService: {
    getMessagesByTicketId: vi.fn(),
    createMessage: vi.fn(),
  },
}));

vi.mock("../services/labelService", () => ({
  labelService: { getActiveLabels: vi.fn(() => Promise.resolve([])) },
}));

vi.mock("../services/userService", () => ({
  userService: { getAllAdmins: vi.fn(() => Promise.resolve([])) },
}));

import { useAuth } from "../context/useAuth.js";
import { ticketService, reopenTicket, closeTicket } from "../services/ticketService";
import { userService } from "../services/userService";
import { ticketMessageService } from "../services/ticketMessageService";

const admin = { id: 1, name: "Admin", email: "admin@test.com", roles: ["ROLE_ADMIN"] };

const makeTicket = (id, title) => ({
  id,
  title,
  description: `Descripcion ${title}`,
  status: "OPEN",
  version: 4,
  priority: "MEDIUM",
  labels: [],
  createdAt: "2025-01-01T10:00:00Z",
  createdById: 2,
  createdByName: "Otro",
  assignedToId: 1,
  assignedToName: "Admin",
});

const makeMessage = (id, content) => ({
  id,
  content,
  authorName: "Otro",
  authorRole: "ROLE_EMPLOYEE",
  createdAt: "2025-01-02T10:00:00Z",
});

const TICKETS = {
  1: makeTicket(1, "Ticket A"),
  2: makeTicket(2, "Ticket B"),
};
const MESSAGES = {
  1: [makeMessage(11, "Mensaje de A")],
  2: [makeMessage(22, "Mensaje de B")],
};

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const renderPage = () => {
  render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={["/tickets/1"]}>
          <Link to="/tickets/2">Abrir B</Link>
          <Routes>
            <Route path="/tickets/:id" element={<DetailTicketPage />} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );
};

const goToB = () => userEvent.click(screen.getByRole("link", { name: "Abrir B" }));

describe("DetailTicketPage al cambiar de ticket", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: admin });
    ticketService.getTicketById.mockImplementation((id) => Promise.resolve(TICKETS[id]));
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) =>
      Promise.resolve(MESSAGES[id])
    );
    ticketMessageService.createMessage.mockResolvedValue({});
  });

  it("muestra solo el ticket nuevo y nada del anterior mientras carga", async () => {
    renderPage();
    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();

    const pendingMessages = deferred();
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) =>
      id === "2" ? pendingMessages.promise : Promise.resolve(MESSAGES[id])
    );
    await goToB();

    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();

    await act(async () => pendingMessages.resolve(MESSAGES[2]));
    expect(await screen.findByText("Mensaje de B")).toBeInTheDocument();
    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();
  });

  it("muestra el subtítulo con la fecha dd/mm/aaaa", async () => {
    ticketService.getTicketById.mockResolvedValue({ ...TICKETS[1], createdAt: "2026-03-05T10:00:00" });
    renderPage();
    expect(await screen.findByText(/Creado el 05\/03\/2026 · Asignado a: Admin/)).toBeInTheDocument();
  });

  it("vacía la respuesta sin enviar del ticket anterior", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByPlaceholderText("Escribe una respuesta..."), "borrador de A");

    await goToB();

    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Escribe una respuesta...")).toHaveValue("");
  });

  it("cierra el modo edición del panel de prioridad y etiquetas", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Cambiar" }));
    expect(screen.getByRole("button", { name: "Guardar Cambios" })).toBeInTheDocument();

    await goToB();

    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar Cambios" })).not.toBeInTheDocument();
  });

  it("muestra la pantalla de carga y no el ticket anterior mientras el nuevo está pendiente", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Ticket A" })).toBeInTheDocument();

    const pendingTicket = deferred();
    ticketService.getTicketById.mockImplementation((id) =>
      id === "2" ? pendingTicket.promise : Promise.resolve(TICKETS[id])
    );
    await goToB();

    expect(screen.queryByRole("heading", { name: "Ticket A" })).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("muestra 'Ticket no encontrado' y no el anterior si el nuevo falla", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByPlaceholderText("Escribe una respuesta..."), "borrador de A");
    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();

    ticketService.getTicketById.mockImplementation((id) =>
      id === "2"
        ? Promise.reject({ response: { status: 404 }, friendlyMessage: "No se pudo cargar B" })
        : Promise.resolve(TICKETS[id])
    );
    await goToB();

    expect(await screen.findByText("Ticket no encontrado")).toBeInTheDocument();
    expect(await screen.findByText("No se pudo cargar B")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ticket A" })).not.toBeInTheDocument();
    expect(screen.queryByText("Mensaje de A")).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Escribe una respuesta...")).not.toBeInTheDocument();
  });

  it("ignora una respuesta tardía del ticket anterior", async () => {
    const lateA = deferred();
    ticketService.getTicketById.mockImplementation((id) =>
      id === "1" ? lateA.promise : Promise.resolve(TICKETS[id])
    );
    renderPage();
    await goToB();
    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();

    await act(async () => lateA.resolve(TICKETS[1]));

    expect(screen.getByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Ticket A" })).not.toBeInTheDocument();
  });

  it("tras enviar una respuesta refresca el historial y vacía el campo", async () => {
    const user = userEvent.setup();
    renderPage();
    const box = await screen.findByPlaceholderText("Escribe una respuesta...");
    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();

    const callsBefore = ticketMessageService.getMessagesByTicketId.mock.calls.length;
    ticketMessageService.getMessagesByTicketId.mockImplementation(() =>
      Promise.resolve([...MESSAGES[1], makeMessage(12, "Respuesta nueva")])
    );
    await user.type(box, "Respuesta nueva");
    await user.click(screen.getByRole("button", { name: "Enviar respuesta" }));

    expect(await screen.findByText("Respuesta nueva", { selector: "p" })).toBeInTheDocument();
    await waitFor(() => expect(box).toHaveValue(""));
    expect(ticketMessageService.getMessagesByTicketId.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(screen.getByRole("heading", { name: "Ticket A" })).toBeInTheDocument();
  });
});

describe("DetailTicketPage mensaje de cierre", () => {
  const TITLE = "Mensaje de cierre";
  const withClosing = (closingMessage, status = "CLOSED") => ({
    ...makeTicket(1, "Ticket A"),
    status,
    closingMessage,
  });

  const openWith = async (ticket) => {
    ticketService.getTicketById.mockResolvedValue(ticket);
    renderPage();
    expect(await screen.findByRole("heading", { name: "Ticket A" })).toBeInTheDocument();
    expect(await screen.findByText("Mensaje de A")).toBeInTheDocument();
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: admin });
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) =>
      Promise.resolve(MESSAGES[id])
    );
  });

  it("muestra título y texto entre la descripción y el historial", async () => {
    await openWith(withClosing("Reiniciado el servidor"));

    const title = screen.getByText(TITLE);
    expect(screen.getByText("Reiniciado el servidor")).toBeInTheDocument();
    const before = screen.getByText("Descripcion Ticket A");
    const after = screen.getByText("Mensaje de A");
    expect(before.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([[null], [""], ["   "]])("no muestra el bloque si el mensaje es %j", async (msg) => {
    await openWith(withClosing(msg));
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it("no muestra el bloque si el ticket no está cerrado", async () => {
    await openWith(withClosing("Reiniciado el servidor", "OPEN"));
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    expect(screen.queryByText("Reiniciado el servidor")).not.toBeInTheDocument();
  });

  it("mantiene los saltos de línea y muestra el HTML como texto literal", async () => {
    await openWith(withClosing("linea uno\nlinea dos <b>negrita</b>"));

    const text = screen.getByText(/linea uno/);
    expect(text.textContent).toBe("linea uno\nlinea dos <b>negrita</b>");
    expect(text).toHaveStyle({ whiteSpace: "pre-line" });
    expect(text.querySelector("b")).toBeNull();
  });
});

describe("DetailTicketPage al guardar etiquetas y prioridad", () => {
  const INACTIVE = { id: 7, name: "Vieja", isActive: false };
  const ERROR_TEXT = "No se han podido guardar todos los cambios.";
  const SUCCESS_TEXT = "Atributos actualizados con éxito";
  const withLabel = { ...makeTicket(2, "Ticket B"), labels: [INACTIVE] };

  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: admin });
    ticketService.getTicketById.mockImplementation((id) =>
      Promise.resolve(id === "2" ? withLabel : TICKETS[id])
    );
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) =>
      Promise.resolve(MESSAGES[id])
    );
    ticketService.changePriority.mockResolvedValue({});
    ticketService.removeLabel.mockResolvedValue({});
  });

  // The panel form is filled by the reset-on-ticket-change logic, so the
  // ticket is opened by navigating to it, as in the tests above.
  const editAndSave = async (user, { changePriority = false } = {}) => {
    await goToB();
    expect(await screen.findByRole("heading", { name: "Ticket B" })).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Cambiar" }));
    if (changePriority) await user.click(screen.getByRole("radio", { name: /Alta/ }));
    // The delete icon of the chip is the only way to remove a label.
    await user.click(screen.getByTestId("CancelIcon"));
    await user.click(screen.getByRole("button", { name: "Guardar Cambios" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar" }));
  };

  it("quita una etiqueta inactiva con su id y muestra el éxito", async () => {
    const user = userEvent.setup();
    renderPage();
    await editAndSave(user);

    expect(await screen.findByText(SUCCESS_TEXT)).toBeInTheDocument();
    expect(ticketService.removeLabel).toHaveBeenCalledWith(2, 7, 4);
    expect(screen.queryByText(ERROR_TEXT)).not.toBeInTheDocument();
  });

  it("si la baja de la etiqueta falla, muestra el error, sale de edición y enseña lo guardado", async () => {
    const user = userEvent.setup();
    ticketService.removeLabel.mockRejectedValue({ friendlyMessage: "otro texto" });
    let loadsOfB = 0;
    ticketService.getTicketById.mockImplementation((id) => {
      if (id !== "2") return Promise.resolve(TICKETS[id]);
      loadsOfB += 1;
      return Promise.resolve(loadsOfB === 1 ? withLabel : { ...withLabel, priority: "HIGH" });
    });
    renderPage();
    await editAndSave(user, { changePriority: true });

    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(SUCCESS_TEXT)).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Cambiar" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Guardar Cambios" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("CancelIcon")).not.toBeInTheDocument();
    expect(screen.getAllByText("Vieja").length).toBeGreaterThan(0);
    expect(screen.getByRole("radio", { name: /Alta/ })).toBeChecked();
  });

  it("si todo se guarda pero falla el refresco, muestra el error y no el éxito", async () => {
    const user = userEvent.setup();
    let loadsOfB = 0;
    ticketService.getTicketById.mockImplementation((id) => {
      if (id !== "2") return Promise.resolve(TICKETS[id]);
      loadsOfB += 1;
      return loadsOfB === 1 ? Promise.resolve(withLabel) : Promise.reject({ friendlyMessage: "Fallo al recargar" });
    });
    renderPage();
    await editAndSave(user);

    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument();
    expect(ticketService.removeLabel).toHaveBeenCalledWith(2, 7, 4);
    expect(screen.queryByText(SUCCESS_TEXT)).not.toBeInTheDocument();
  });
});


describe("DetailTicketPage al asignar administrador con más de 20 admins", () => {
  const BASE = "http://localhost:8080";
  const ALL = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, name: `Admin ${i + 1}` }));
  const server = setupServer();

  const servePages = () =>
    server.use(
      http.get(`${BASE}/api/users/admins`, ({ request }) => {
        const url = new URL(request.url);
        const p = Number(url.searchParams.get("page") ?? 0);
        const size = Number(url.searchParams.get("size") ?? 20);
        const totalPages = Math.ceil(ALL.length / size);
        return HttpResponse.json({
          content: ALL.slice(p * size, (p + 1) * size),
          totalPages,
          totalElements: ALL.length,
          last: p >= totalPages - 1,
        });
      })
    );

  beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
  afterAll(() => server.close());
  afterEach(() => {
    server.resetHandlers();
    userService.getAllAdmins.mockImplementation(() => Promise.resolve([]));
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    const actual = await vi.importActual("../services/userService");
    userService.getAllAdmins.mockImplementation(() => actual.getAllAdmins());
    useAuth.mockReturnValue({ user: admin });
    ticketService.getTicketById.mockImplementation((id) =>
      Promise.resolve({ ...TICKETS[id], assignedToId: 33, assignedToName: "Admin 33" })
    );
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) =>
      Promise.resolve(MESSAGES[id])
    );
    ticketService.assignAdmin.mockResolvedValue({});
    servePages();
  });

  it("lista y permite elegir un admin posterior al 20, y preselecciona al asignado", async () => {
    const user = userEvent.setup();
    renderPage();
    const select = await screen.findByRole("combobox");
    await waitFor(() => expect(select).toHaveTextContent("Admin 33"));

    await user.click(select);
    expect(screen.getAllByRole("option")).toHaveLength(45);
    expect(screen.getByRole("option", { name: "Admin 21" })).toBeInTheDocument();

    await user.click(screen.getByRole("option", { name: "Admin 45" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(ticketService.assignAdmin).toHaveBeenCalledWith(1, 45, 4));
  });

  it("si falla una página muestra el error y deshabilita el select sin lista parcial", async () => {
    server.use(
      http.get(`${BASE}/api/users/admins`, ({ request }) => {
        const p = Number(new URL(request.url).searchParams.get("page") ?? 0);
        if (p >= 1) return HttpResponse.json({ mensaje: "boom" }, { status: 500 });
        return HttpResponse.json({
          content: ALL.slice(0, 20),
          totalPages: 3,
          totalElements: 45,
          last: false,
        });
      })
    );
    renderPage();
    expect(await screen.findByText("No se han podido cargar los administradores.")).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-disabled", "true");
  });

  it("sin admins el select no tiene opciones y Guardar está deshabilitado", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE}/api/users/admins`, () =>
        HttpResponse.json({ content: [], totalPages: 0, totalElements: 0, last: true })
      )
    );
    renderPage();
    const select = await screen.findByRole("combobox");
    await user.click(select);
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("button", { name: "Guardar" })).toBeDisabled();
  });
});


describe("DetailTicketPage envía la versión cargada y avisa de los conflictos", () => {
  const CONFLICT = "El ticket ha cambiado. Recárgalo antes de guardar.";
  const conflict = { response: { status: 409 }, friendlyMessage: "otro texto" };

  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: admin });
    ticketService.getTicketById.mockImplementation((id) =>
      Promise.resolve({ ...TICKETS[id], version: 9 })
    );
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) =>
      Promise.resolve(MESSAGES[id])
    );
  });

  it("al cerrar el ticket envía la versión que devolvió la carga", async () => {
    const user = userEvent.setup();
    closeTicket.mockResolvedValue({});
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Cerrar ticket" }));
    await user.type(await screen.findByRole("textbox", { name: /Mensaje de cierre/ }), "Resuelto");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cerrar ticket" }));

    await waitFor(() => expect(closeTicket).toHaveBeenCalledWith(1, "Resuelto", 9));
  });

  it("al reabrir con un 409 muestra el aviso y no recarga el ticket", async () => {
    const user = userEvent.setup();
    ticketService.getTicketById.mockImplementation((id) =>
      Promise.resolve({ ...TICKETS[id], status: "CLOSED", version: 9 })
    );
    reopenTicket.mockRejectedValue(conflict);
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Reabrir Ticket" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText(CONFLICT)).toBeInTheDocument();
    expect(reopenTicket).toHaveBeenCalledWith(1, 9);
    expect(screen.queryByText("otro texto")).not.toBeInTheDocument();
    expect(ticketService.getTicketById).toHaveBeenCalledTimes(1);
  });

  it("al reabrir con otro error mantiene el texto anterior", async () => {
    const user = userEvent.setup();
    ticketService.getTicketById.mockImplementation((id) =>
      Promise.resolve({ ...TICKETS[id], status: "CLOSED", version: 9 })
    );
    reopenTicket.mockRejectedValue({ friendlyMessage: "Fallo del servidor" });
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Reabrir Ticket" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText("Fallo del servidor")).toBeInTheDocument();
    expect(screen.queryByText(CONFLICT)).not.toBeInTheDocument();
  });

  it("al asignar admin con un 409 muestra el aviso, mantiene el admin elegido y no recarga", async () => {
    const user = userEvent.setup();
    userService.getAllAdmins.mockResolvedValue([
      { id: 1, name: "Admin" },
      { id: 2, name: "Otro admin" },
    ]);
    ticketService.assignAdmin.mockRejectedValue(conflict);
    renderPage();
    const select = await screen.findByRole("combobox");
    await waitFor(() => expect(select).toHaveTextContent("Admin"));
    await user.click(select);
    await user.click(await screen.findByRole("option", { name: "Otro admin" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText(CONFLICT)).toBeInTheDocument();
    expect(ticketService.assignAdmin).toHaveBeenCalledWith(1, 2, 9);
    expect(screen.getByRole("combobox")).toHaveTextContent("Otro admin");
    expect(ticketService.getTicketById).toHaveBeenCalledTimes(1);
  });

  it("al asignar admin con otro error mantiene el texto anterior", async () => {
    const user = userEvent.setup();
    userService.getAllAdmins.mockResolvedValue([
      { id: 1, name: "Admin" },
      { id: 2, name: "Otro admin" },
    ]);
    ticketService.assignAdmin.mockRejectedValue({});
    renderPage();
    const select = await screen.findByRole("combobox");
    await waitFor(() => expect(select).toHaveTextContent("Admin"));
    await user.click(select);
    await user.click(await screen.findByRole("option", { name: "Otro admin" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Error al reasignar administrador.")).toBeInTheDocument();
    expect(screen.queryByText(CONFLICT)).not.toBeInTheDocument();
  });
});

// jsdom does not evaluate media queries, so read the emotion rules by hand.
const ruleValue = (el, prop, inMd) => {
  const classes = [...el.classList];
  let found;
  const visit = (rules, media) => {
    for (const rule of rules) {
      if (rule.media) {
        const text = rule.media.mediaText;
        visit(rule.cssRules, /min-width:\s*900px/.test(text) ? "md" : /min-width:\s*0(px)?\)/.test(text) ? null : "other");
      } else if (rule.selectorText && rule.style && media === (inMd ? "md" : null)) {
        const hit = classes.some((c) => rule.selectorText.split(",").some((s) => s.trim() === `.${c}`));
        const v = rule.style.getPropertyValue(prop);
        if (hit && v) found = v;
      }
    }
  };
  for (const sheet of document.styleSheets) visit(sheet.cssRules, null);
  return found;
};

describe("DetailTicketPage maquetación", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: admin });
    ticketService.getTicketById.mockImplementation((id) => Promise.resolve(TICKETS[id]));
    ticketMessageService.getMessagesByTicketId.mockImplementation((id) => Promise.resolve(MESSAGES[id]));
  });

  const columns = async () => {
    renderPage();
    let node = (await screen.findByPlaceholderText("Escribe una respuesta...")).parentElement;
    while (node && ruleValue(node.parentElement, "gap", false) === undefined) node = node.parentElement;
    return { container: node.parentElement, left: node, right: node.nextElementSibling };
  };

  it("en escritorio las dos columnas y el hueco caben en el 100%", async () => {
    const { container, left, right } = await columns();
    expect(ruleValue(container, "gap", false)).toBe("32px");
    const flexOf = (el) => ruleValue(el, "flex", true) ?? ruleValue(el, "flex-basis", true) ?? "";
    const leftFlex = flexOf(left);
    const rightFlex = flexOf(right);
    const leftGrows = /^1\b/.test(leftFlex);
    const bothCalc = leftFlex.includes("calc(") && rightFlex.includes("calc(");
    const pct = (f) => parseFloat((f.match(/([\d.]+)%/) || [0, 0])[1]);
    const fitsWithGap = leftGrows || bothCalc || pct(leftFlex) + pct(rightFlex) < 100;
    expect(fitsWithGap).toBe(true);
    expect(right.textContent).toMatch(/Prioridad|Estado|Asignado/i);
  });

  it("en móvil la columna principal va encima de la barra lateral", async () => {
    const { container, left, right } = await columns();
    expect(ruleValue(container, "flex-direction", false)).toBe("column");
    expect(ruleValue(container, "flex-direction", true)).toBe("row");
    expect(left.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(ruleValue(left, "order", false)).toBeUndefined();
    expect(ruleValue(left, "min-width", false)).toBe("0px");
  });
});
