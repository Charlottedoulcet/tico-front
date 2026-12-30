import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, within, waitFor, renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import { SnackbarProvider } from "notistack";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import MyTickets from "../pages/MyTickets.jsx";
import { useProgressiveFetch } from "../hooks/useProgressiveFetch.js";
import { useUsers } from "../hooks/useUsers.js";
import { useLabels } from "../hooks/useLabels.js";

vi.mock("../services/ticketService", () => ({
  ticketService: {
    getAssignedTickets: vi.fn(),
    getAllTickets: vi.fn(),
    getMyTickets: vi.fn(),
  },
}));

vi.mock("../services/userService", () => ({
  userService: { getAllUsers: vi.fn(), createUser: vi.fn() },
}));

vi.mock("../services/labelService", () => ({
  labelService: { getAllLabels: vi.fn(), createLabel: vi.fn() },
}));

import { ticketService } from "../services/ticketService";
import { userService } from "../services/userService";
import { labelService } from "../services/labelService";

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const makeTicket = (id, title, extra = {}) => ({
  id,
  title,
  status: "OPEN",
  priority: "MEDIUM",
  labels: [],
  createdAt: "2025-01-01T10:00:00Z",
  createdByName: "Otro",
  assignedToId: 7,
  assignedToName: "Admin",
  ...extra,
});

// 23 active tickets (15 OPEN + 8 IN_PROGRESS) and 3 CLOSED. Tickets 2 and 3 are unassigned.
const ALL = [
  ...Array.from({ length: 15 }, (_, i) =>
    makeTicket(i + 1, `Ticket ${i + 1}`, i === 1 || i === 2 ? { assignedToId: null, assignedToName: null } : {})
  ),
  ...Array.from({ length: 8 }, (_, i) => makeTicket(16 + i, `Ticket ${16 + i}`, { status: "IN_PROGRESS" })),
  ...Array.from({ length: 3 }, (_, i) => makeTicket(24 + i, `Cerrado ${24 + i}`, { status: "CLOSED" })),
];

// Fake of the three list endpoints: filters and paginates like the server.
const serve = (rows = ALL) => (params = {}) => {
  const { page = 0, size = 20, status, search, unassigned } = params;
  let list = rows;
  if (status) list = list.filter((t) => status.split(",").includes(t.status));
  if (search) {
    list = list.filter((t) => t.title.toLowerCase().includes(search.toLowerCase()) || String(t.id) === search);
  }
  if (unassigned) list = list.filter((t) => !t.assignedToId);
  return Promise.resolve({ content: list.slice(page * size, (page + 1) * size), totalElements: list.length });
};

const reqs = (method) => ticketService[method].mock.calls.map(([params]) => params);
const tableReqs = (method, status) => reqs(method).filter((p) => p.size === 5 && p.status === status);
const cardReqs = (method) => reqs(method).filter((p) => p.size === 1);

const ACTIVE = "OPEN,IN_PROGRESS";
const activeSection = () => screen.getByRole("region", { name: "Tabla de Tickets activos" });
const closedSection = () => screen.getByRole("region", { name: "Tabla de Tickets cerrados" });
const statsRegion = () => screen.getByRole("region", { name: "Estadísticas de tickets" });
const cardValue = (name) => within(statsRegion()).getByText(name).closest("article");
const rowTitles = (section) =>
  within(section)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[1].textContent);

const renderPage = (initialPath) =>
  render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <nav>
            <Link to="/assigned">ir asignados</Link>
            <Link to="/all-tickets">ir todos</Link>
          </nav>
          <Routes>
            <Route path="/" element={<MyTickets />} />
            <Route path="/assigned" element={<MyTickets viewType="assigned" />} />
            <Route path="/all-tickets" element={<MyTickets viewType="all" />} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );

const sortSelect = () => screen.getByRole("combobox");
const searchBox = () => screen.getByPlaceholderText("Buscar ID o título...");

beforeEach(() => {
  vi.clearAllMocks();
  ticketService.getMyTickets.mockImplementation(serve());
  ticketService.getAssignedTickets.mockImplementation(serve());
  ticketService.getAllTickets.mockImplementation(serve());
});

describe("MyTickets: paginación en el servidor", () => {
  it.each([
    ["/", "getMyTickets", ["getAssignedTickets", "getAllTickets"]],
    ["/assigned", "getAssignedTickets", ["getMyTickets", "getAllTickets"]],
    ["/all-tickets", "getAllTickets", ["getMyTickets", "getAssignedTickets"]],
  ])("%s: una petición por tabla (page=0&size=5) y una por tarjeta, en su endpoint", async (path, method, others) => {
    renderPage(path);
    await screen.findAllByText("Ticket 1");
    await waitFor(() => expect(reqs(method).length).toBeGreaterThanOrEqual(5));

    expect(tableReqs(method, ACTIVE)).toEqual([expect.objectContaining({ page: 0, size: 5 })]);
    expect(tableReqs(method, "CLOSED")).toEqual([expect.objectContaining({ page: 0, size: 5 })]);
    const cards = cardReqs(method).map((p) => p.status ?? (p.unassigned ? "unassigned" : undefined)).sort();
    expect(cards).toEqual(
      path === "/all-tickets" ? ["CLOSED", "IN_PROGRESS", "OPEN", "unassigned"] : ["CLOSED", "IN_PROGRESS", "OPEN"]
    );
    // Nothing loops over further pages.
    expect(reqs(method)).toHaveLength(path === "/all-tickets" ? 6 : 5);
    for (const other of others) expect(ticketService[other]).not.toHaveBeenCalled();
  });

  it("con 23 tickets activos el paginador tiene 5 páginas y las tarjetas cuentan todos los tickets", async () => {
    renderPage("/");
    await screen.findAllByText("Ticket 1");

    await waitFor(() => expect(cardValue("Abiertos")).toHaveTextContent("15"));
    expect(cardValue("En curso")).toHaveTextContent("8");
    expect(cardValue("Cerrados")).toHaveTextContent("3");
    expect(screen.getByText("23 tickets activos · 3 cerrados")).toBeInTheDocument();
    expect(within(activeSection()).getByRole("button", { name: "Go to page 5" })).toBeInTheDocument();
    expect(within(activeSection()).queryByRole("button", { name: "Go to page 6" })).not.toBeInTheDocument();
    expect(within(closedSection()).queryByRole("button", { name: /page/ })).not.toBeInTheDocument();
  });

  it("la página 2 de la tabla activa pide page=1 solo para esa tabla", async () => {
    const user = userEvent.setup();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    const closedBefore = tableReqs("getMyTickets", "CLOSED").length;

    await user.click(within(activeSection()).getByRole("button", { name: "Go to page 2" }));

    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE).map((p) => p.page)).toEqual([0, 1]));
    expect(await within(activeSection()).findAllByText("Ticket 6")).not.toHaveLength(0);
    expect(tableReqs("getMyTickets", "CLOSED")).toHaveLength(closedBefore);
  });

  it("el paginador se maneja con teclado", async () => {
    const user = userEvent.setup();
    renderPage("/");
    await screen.findAllByText("Ticket 1");

    within(activeSection()).getByRole("button", { name: "Go to page 2" }).focus();
    await user.keyboard("{Enter}");

    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE).map((p) => p.page)).toEqual([0, 1]));
    expect(await within(activeSection()).findByRole("button", { name: "page 2" })).toHaveAttribute("aria-current", "page");
  });

  it("una tabla sin resultados no muestra filas ni paginador y no falla con totalElements 0", async () => {
    ticketService.getMyTickets.mockImplementation(serve([]));
    renderPage("/");

    expect(await screen.findByText("0 tickets activos · 0 cerrados")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ver/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /page/ })).not.toBeInTheDocument();
    expect(cardValue("Abiertos")).toHaveTextContent("0");
  });

  it("el subtítulo usa el singular con 1 ticket activo", async () => {
    ticketService.getMyTickets.mockImplementation(serve([makeTicket(1, "Solo uno")]));
    renderPage("/");

    expect(await screen.findByText("1 ticket activo · 0 cerrados")).toBeInTheDocument();
  });
});

describe("MyTickets: búsqueda en el servidor", () => {
  it("envía search recortado tras el debounce, vuelve a la página 1 y muestra la respuesta del servidor", async () => {
    const user = userEvent.setup();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    await user.click(within(activeSection()).getByRole("button", { name: "Go to page 3" }));
    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE).map((p) => p.page)).toEqual([0, 2]));

    await user.type(searchBox(), " Ticket 22 ");
    expect(reqs("getMyTickets").filter((p) => p.search !== undefined)).toHaveLength(0);

    await waitFor(() => expect(reqs("getMyTickets").some((p) => p.search === "Ticket 22")).toBe(true));
    const searched = reqs("getMyTickets").filter((p) => p.search !== undefined);
    expect(searched).toEqual([expect.objectContaining({ search: "Ticket 22", page: 0, size: 5, status: ACTIVE })]);
    expect(await within(activeSection()).findAllByText("Ticket 22")).not.toHaveLength(0);
    expect(within(activeSection()).queryByText("Ticket 11")).not.toBeInTheDocument();
    expect(tableReqs("getMyTickets", "CLOSED").every((p) => p.search === undefined)).toBe(true);
    expect(cardReqs("getMyTickets").every((p) => p.search === undefined)).toBe(true);
  });

  it("una búsqueda sin coincidencias muestra 'No hay resultados' en los tickets activos", async () => {
    const user = userEvent.setup();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    expect(within(activeSection()).queryByText("No hay resultados")).not.toBeInTheDocument();

    await user.type(searchBox(), "zzzz");

    expect((await within(activeSection()).findAllByText("No hay resultados")).length).toBeGreaterThan(0);
  });

  it("encuentra por ID un ticket que no está en la página actual", async () => {
    const user = userEvent.setup();
    renderPage("/");
    await screen.findAllByText("Ticket 1");

    await user.type(searchBox(), "23");

    expect(await within(activeSection()).findAllByText("Ticket 23")).not.toHaveLength(0);
    expect(reqs("getMyTickets").some((p) => p.search === "23")).toBe(true);
  });
});

describe("MyTickets: orden en el servidor", () => {
  it.each([
    ["Más antiguos", "updatedAt,asc"],
    ["Mayor prioridad", "priority,desc"],
    ["Estado", "status,asc"],
  ])("'%s' envía sort=%s y vuelve a la página 1", async (label, sort) => {
    const user = userEvent.setup();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    await user.click(within(activeSection()).getByRole("button", { name: "Go to page 2" }));
    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE)).toHaveLength(2));

    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: label }));

    await waitFor(() => {
      const last = tableReqs("getMyTickets", ACTIVE).at(-1);
      expect(last).toEqual(expect.objectContaining({ sort, page: 0, size: 5 }));
    });
    expect(tableReqs("getMyTickets", "CLOSED").every((p) => p.sort === undefined || p.sort === "updatedAt,desc")).toBe(true);
  });

  it("al volver a un orden anterior la tabla empieza en la página 1", async () => {
    const user = userEvent.setup();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    await user.click(within(activeSection()).getByRole("button", { name: "Go to page 3" }));
    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE).at(-1).page).toBe(2));

    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Estado" }));
    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE).at(-1).sort).toBe("status,asc"));
    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Más recientes" }));

    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE).at(-1).sort).toBe("updatedAt,desc"));
    expect(tableReqs("getMyTickets", ACTIVE).at(-1).page).toBe(0);
    expect(within(activeSection()).getByRole("button", { name: "page 1" })).toHaveAttribute("aria-current", "page");
  });

  it("'Más recientes' envía sort=updatedAt,desc", async () => {
    const user = userEvent.setup();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Estado" }));
    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE)).toHaveLength(2));

    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Más recientes" }));

    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE).at(-1).sort).toBe("updatedAt,desc"));
  });

  it("las filas salen en el orden del servidor, sin reordenar en el cliente", async () => {
    const user = userEvent.setup();
    const low = makeTicket(1, "Baja primero", { priority: "LOW" });
    const critical = makeTicket(2, "Crítica después", { priority: "CRITICAL" });
    ticketService.getMyTickets.mockImplementation(({ size, status }) =>
      Promise.resolve({
        content: status === ACTIVE ? [low, critical] : [],
        totalElements: size === 1 ? 0 : status === ACTIVE ? 2 : 0,
      })
    );
    renderPage("/");
    await screen.findAllByText("Baja primero");

    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Mayor prioridad" }));
    await waitFor(() => expect(reqs("getMyTickets").some((p) => p.sort === "priority,desc")).toBe(true));

    expect(rowTitles(activeSection())).toEqual(["Baja primero", "Crítica después"]);
  });

  it("en all, 'Sin asignar' envía unassigned=true con sort=updatedAt,desc y hay tarjeta propia", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await screen.findAllByText("Ticket 1");
    await waitFor(() => expect(cardValue("Sin asignar")).toHaveTextContent("2"));
    expect(cardReqs("getAllTickets")).toContainEqual(expect.objectContaining({ unassigned: true, size: 1 }));

    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Sin asignar" }));

    await waitFor(() =>
      expect(tableReqs("getAllTickets", ACTIVE).at(-1)).toEqual(
        expect.objectContaining({ unassigned: true, sort: "updatedAt,desc", page: 0 })
      )
    );
    await waitFor(() => expect(rowTitles(activeSection())).toEqual(["Ticket 2", "Ticket 3"]));
  });

  it.each([
    ["/", "getMyTickets"],
    ["/assigned", "getAssignedTickets"],
  ])("%s: no hay opción ni tarjeta 'Sin asignar'", async (path, method) => {
    const user = userEvent.setup();
    renderPage(path);
    await screen.findAllByText("Ticket 1");
    const stats = statsRegion();

    await user.click(sortSelect());
    expect(await screen.findByRole("option", { name: "Más antiguos" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Sin asignar" })).not.toBeInTheDocument();
    expect(within(stats).queryByText("Sin asignar")).not.toBeInTheDocument();
    expect(reqs(method).some((p) => p.unassigned)).toBe(false);
  });
});

describe("MyTickets: respuestas antiguas", () => {
  it("una respuesta lenta de un orden anterior no pisa la de uno más nuevo", async () => {
    const user = userEvent.setup();
    const slow = deferred();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    const fast = serve();
    ticketService.getMyTickets.mockImplementation((params) =>
      params.sort === "updatedAt,asc" ? slow.promise : fast(params)
    );

    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Más antiguos" }));
    await waitFor(() => expect(reqs("getMyTickets").some((p) => p.sort === "updatedAt,asc")).toBe(true));
    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Estado" }));
    await waitFor(() => expect(reqs("getMyTickets").some((p) => p.sort === "status,asc")).toBe(true));

    await act(async () => slow.resolve({ content: [makeTicket(99, "Respuesta vieja")], totalElements: 1 }));

    expect(screen.queryByText("Respuesta vieja")).not.toBeInTheDocument();
    expect(rowTitles(activeSection())).toEqual(["Ticket 1", "Ticket 2", "Ticket 3", "Ticket 4", "Ticket 5"]);
  });

  it.each(["Go to page 2", "búsqueda"])("mientras carga (%s) no muestra las filas de la consulta anterior", async (action) => {
    const user = userEvent.setup();
    const slow = deferred();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    const fast = serve();
    ticketService.getMyTickets.mockImplementation((params) =>
      params.status === ACTIVE && (params.page === 1 || params.search) ? slow.promise : fast(params)
    );

    if (action === "búsqueda") {
      await user.type(within(activeSection()).getByPlaceholderText("Buscar ID o título..."), "zzz");
    } else {
      await user.click(within(activeSection()).getByRole("button", { name: action }));
    }

    await waitFor(() => expect(within(activeSection()).getByRole("progressbar")).toBeInTheDocument());
    expect(within(activeSection()).queryByText("Ticket 1")).not.toBeInTheDocument();
    // The toolbar stays mounted, so the search field keeps its value and focus.
    expect(within(activeSection()).getByPlaceholderText("Buscar ID o título...")).toBeInTheDocument();

    await act(async () => slow.resolve({ content: [makeTicket(99, "Respuesta nueva")], totalElements: 23 }));
    expect(within(activeSection()).getAllByText("Respuesta nueva").length).toBeGreaterThan(0);
    expect(within(activeSection()).queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("una respuesta lenta de otra página no pisa la página actual", async () => {
    const user = userEvent.setup();
    const slow = deferred();
    renderPage("/");
    await screen.findAllByText("Ticket 1");
    const fast = serve();
    ticketService.getMyTickets.mockImplementation((params) =>
      params.page === 1 && params.status === ACTIVE ? slow.promise : fast(params)
    );

    await user.click(within(activeSection()).getByRole("button", { name: "Go to page 2" }));
    await user.click(within(activeSection()).getByRole("button", { name: "Go to page 3" }));
    await waitFor(() => expect(within(activeSection()).getAllByText("Ticket 11").length).toBeGreaterThan(0));
    await act(async () => slow.resolve({ content: [makeTicket(99, "Respuesta vieja")], totalElements: 23 }));

    expect(screen.queryByText("Respuesta vieja")).not.toBeInTheDocument();
    expect(within(activeSection()).getByRole("button", { name: "page 3" })).toHaveAttribute("aria-current", "page");
  });
});

describe("MyTickets: cambio rápido entre listas", () => {
  it("muestra solo los tickets de all-tickets aunque la petición de asignados resuelva la última", async () => {
    const user = userEvent.setup();
    const assigned = deferred();
    ticketService.getAssignedTickets.mockImplementation(() => assigned.promise);
    ticketService.getAllTickets.mockImplementation(serve([makeTicket(11, "Global uno")]));
    renderPage("/assigned");
    await user.click(screen.getByRole("link", { name: "ir todos" }));
    expect(await screen.findAllByText("Global uno")).not.toHaveLength(0);

    await act(async () => assigned.resolve({ content: [makeTicket(1, "Asignado uno")], totalElements: 1 }));

    expect(screen.queryByText("Asignado uno")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Todos los tickets" })).toBeInTheDocument();
  });

  it("no muestra snackbar de error si falla una petición superada", async () => {
    const user = userEvent.setup();
    const assigned = deferred();
    ticketService.getAssignedTickets.mockImplementation(() => assigned.promise);
    ticketService.getAllTickets.mockImplementation(serve([makeTicket(11, "Global uno")]));
    renderPage("/assigned");
    await user.click(screen.getByRole("link", { name: "ir todos" }));

    await act(async () => assigned.reject({ friendlyMessage: "Fallo asignados" }));

    expect(await screen.findAllByText("Global uno")).not.toHaveLength(0);
    expect(screen.queryByText("Fallo asignados")).not.toBeInTheDocument();
  });

  it("orden y búsqueda de una lista no se arrastran a otra", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await screen.findAllByText("Ticket 1");
    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Sin asignar" }));
    await user.type(searchBox(), "Ticket");

    await user.click(screen.getByRole("link", { name: "ir asignados" }));
    await screen.findAllByText("Ticket 1");

    expect(sortSelect()).toHaveTextContent("Más recientes");
    expect(searchBox()).toHaveValue("");
    const assignedActive = tableReqs("getAssignedTickets", ACTIVE);
    expect(assignedActive).toHaveLength(1);
    expect(assignedActive[0].unassigned).toBeUndefined();
    expect(assignedActive[0].search).toBeUndefined();
  });

  it("el selector de orden se puede usar con teclado tras cambiar de lista", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await screen.findAllByText("Ticket 1");
    await user.click(screen.getByRole("link", { name: "ir asignados" }));
    await screen.findAllByText("Ticket 1");

    // Focus is on the clicked link; tab through the next link and the search box.
    await user.tab();
    await user.tab();
    await user.tab();
    expect(sortSelect()).toHaveFocus();
    await user.keyboard("{Enter}");
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowDown}{Enter}");

    await waitFor(() => expect(sortSelect()).toHaveTextContent("Más antiguos"));
    await waitFor(() => expect(tableReqs("getAssignedTickets", ACTIVE).at(-1).sort).toBe("updatedAt,asc"));
  });
});

describe("useProgressiveFetch", () => {
  const wrapper = ({ children }) => <SnackbarProvider>{children}</SnackbarProvider>;

  it("carga todas las páginas y refetch recarga los datos", async () => {
    const fetchFn = vi.fn(async (page) => {
      if (page === 0) return [{ id: 0 }, { id: 1 }];
      return [{ id: 99 }];
    });
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 2), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(3));
    await waitFor(() => expect(result.current.isSyncing).toBe(false));

    await act(async () => { await result.current.refetch(); });
    expect(fetchFn).toHaveBeenCalledTimes(4);
    expect(result.current.data).toHaveLength(3);
  });

  it("un refetch sustituye a una ejecución en curso y se ignoran sus resultados", async () => {
    const first = deferred();
    const second = deferred();
    const fetchFn = vi.fn()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 20), { wrapper });

    act(() => { result.current.refetch(); });
    await act(async () => second.resolve([{ id: 2 }]));
    await act(async () => first.resolve([{ id: 1 }]));

    expect(result.current.data).toEqual([{ id: 2 }]);
    expect(result.current.isSyncing).toBe(false);
  });

  it("useUsers carga todas las páginas y recarga tras crear un usuario", async () => {
    let version = 0;
    userService.getAllUsers.mockImplementation(async (page) =>
      page === 0
        ? Array.from({ length: 20 }, (_, i) => ({ id: i, isActive: true }))
        : [{ id: 100 + version, isActive: false }]
    );
    userService.createUser.mockImplementation(async () => { version = 1; });
    const { result } = renderHook(() => useUsers(), { wrapper });

    await waitFor(() => expect(result.current.users).toHaveLength(21));
    expect(result.current.inactiveUsers.map((u) => u.id)).toEqual([100]);

    await act(async () => { await result.current.createUser({ name: "Nuevo" }); });
    await waitFor(() => expect(result.current.inactiveUsers.map((u) => u.id)).toEqual([101]));
    expect(result.current.users).toHaveLength(21);
  });

  describe("useUsers avisa si el email de activación no se envió", () => {
    const OK = "Usuario creado correctamente";
    const WARN = "Usuario creado, pero no se ha podido enviar el email de activación.";

    const setup = async (createAnswer) => {
      let version = 0;
      userService.getAllUsers.mockImplementation(async () => [{ id: 100 + version, isActive: false }]);
      userService.createUser.mockImplementation(async () => { version = 1; return createAnswer; });
      const hook = renderHook(() => useUsers(), { wrapper });
      await waitFor(() => expect(hook.result.current.users.map((u) => u.id)).toEqual([100]));
      return hook;
    };

    it("con activationEmailSent false muestra solo el aviso (warning) y recarga la lista", async () => {
      const { result } = await setup({ activationEmailSent: false });

      await act(async () => { await result.current.createUser({ name: "Nuevo" }); });

      const warning = await screen.findByText(WARN);
      expect(warning.closest(".notistack-MuiContent")).toHaveClass("notistack-MuiContent-warning");
      expect(screen.queryByText(OK)).not.toBeInTheDocument();
      await waitFor(() => expect(result.current.users.map((u) => u.id)).toEqual([101]));
    });

    it("con activationEmailSent true muestra solo el éxito", async () => {
      const { result } = await setup({ activationEmailSent: true });

      await act(async () => { await result.current.createUser({ name: "Nuevo" }); });

      const ok = await screen.findByText(OK);
      expect(ok.closest(".notistack-MuiContent")).toHaveClass("notistack-MuiContent-success");
      expect(screen.queryByText(WARN)).not.toBeInTheDocument();
    });

    it.each([
      ["sin el campo", {}],
      ["con respuesta undefined", undefined],
    ])("%s muestra el éxito y ningún aviso", async (_, answer) => {
      const { result } = await setup(answer);

      await act(async () => { await result.current.createUser({ name: "Nuevo" }); });

      expect(await screen.findByText(OK)).toBeInTheDocument();
      expect(screen.queryByText(WARN)).not.toBeInTheDocument();
    });

    it("si la creación falla no muestra ningún mensaje de creado ni aviso", async () => {
      const { result } = await setup({ activationEmailSent: false });
      userService.createUser.mockRejectedValueOnce(new Error("boom"));

      await act(async () => {
        await expect(result.current.createUser({ name: "Nuevo" })).rejects.toThrow("boom");
      });

      expect(screen.queryByText(OK)).not.toBeInTheDocument();
      expect(screen.queryByText(WARN)).not.toBeInTheDocument();
    });
  });

  it("useLabels carga todas las páginas y recarga tras crear una etiqueta", async () => {
    let version = 0;
    labelService.getAllLabels.mockImplementation(async (page) =>
      page === 0
        ? Array.from({ length: 20 }, (_, i) => ({ id: i, active: true }))
        : [{ id: 100 + version, active: false }]
    );
    labelService.createLabel.mockImplementation(async () => { version = 1; });
    const { result } = renderHook(() => useLabels(), { wrapper });

    await waitFor(() => expect(result.current.activeLabels).toHaveLength(20));
    await waitFor(() => expect(result.current.inactiveLabels.map((l) => l.id)).toEqual([100]));

    await act(async () => { await result.current.createLabel({ name: "Nueva", color: "#fff" }); });
    await waitFor(() => expect(result.current.inactiveLabels.map((l) => l.id)).toEqual([101]));
    expect(result.current.activeLabels).toHaveLength(20);
  });
});
