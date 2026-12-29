import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, within, waitFor, renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import { SnackbarProvider } from "notistack";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import MyTickets from "../pages/MyTickets.jsx";
import UsersPage from "../pages/UsersPage.jsx";
import LabelsPage from "../pages/LabelsPage.jsx";
import { useProgressiveFetch } from "../hooks/useProgressiveFetch.js";
import { useLabelForm } from "../hooks/useLabelForm.js";
import LoadError from "../components/common/LoadError.jsx";
import CreateLabelModal from "../components/labels/CreateLabelModal.jsx";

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

const MESSAGE = "No se han podido cargar los datos.";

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

const wrap = (ui, path = "/") => (
  <ThemeProvider theme={theme}>
    <SnackbarProvider>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </SnackbarProvider>
  </ThemeProvider>
);

const expectErrorView = () => {
  expect(screen.getByText(MESSAGE)).toHaveAttribute("role", "alert");
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
};

describe("LoadError", () => {
  it("muestra el mensaje y llama a onRetry con ratón y con teclado", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <LoadError onRetry={onRetry} />
      </ThemeProvider>
    );

    expect(screen.getByText(MESSAGE)).toHaveAttribute("role", "alert");
    await user.tab();
    const button = screen.getByRole("button", { name: "Reintentar" });
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onRetry).toHaveBeenCalledTimes(2);
    await user.click(button);
    expect(onRetry).toHaveBeenCalledTimes(3);
  });
});

const ACTIVE = "OPEN,IN_PROGRESS";

const serve = (rows) => (params = {}) => {
  const { page = 0, size = 20, status } = params;
  const list = status ? rows.filter((t) => status.split(",").includes(t.status)) : rows;
  return Promise.resolve({ content: list.slice(page * size, (page + 1) * size), totalElements: list.length });
};

const reqs = (method) => ticketService[method].mock.calls.map(([params]) => params);
const tableReqs = (method, status) => reqs(method).filter((p) => p.size === 5 && p.status === status);

const ROWS = [
  ...Array.from({ length: 12 }, (_, i) => makeTicket(i + 1, `Ticket ${i + 1}`)),
  makeTicket(30, "Cerrado 30", { status: "CLOSED" }),
];

describe("MyTickets: error de carga", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["default", "getMyTickets"],
    ["assigned", "getAssignedTickets"],
    ["all", "getAllTickets"],
  ])("vista %s: muestra el error con Reintentar si falla la primera página", async (viewType, method) => {
    ticketService[method].mockRejectedValue({ friendlyMessage: "Fallo" });
    render(wrap(<MyTickets viewType={viewType} />));

    expect((await screen.findAllByRole("button", { name: "Reintentar" }))[0]).toBeInTheDocument();
    expect(screen.getAllByText(MESSAGE)[0]).toHaveAttribute("role", "alert");
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("mientras carga la primera página muestra la pantalla de carga", async () => {
    const pending = deferred();
    ticketService.getMyTickets.mockImplementation(() => pending.promise);
    render(wrap(<MyTickets />));

    expect(await screen.findByRole("progressbar")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });

  it("Reintentar vuelve a pedir la primera página y muestra los datos reales", async () => {
    const user = userEvent.setup();
    const ok = serve(ROWS);
    ticketService.getMyTickets.mockImplementation((params) =>
      params.status === ACTIVE && params.size === 5 && tableReqs("getMyTickets", ACTIVE).length === 1
        ? Promise.reject({ friendlyMessage: "Fallo" })
        : ok(params)
    );
    render(wrap(<MyTickets />));

    await user.click((await screen.findAllByRole("button", { name: "Reintentar" }))[0]);

    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE)).toHaveLength(2));
    expect(await screen.findByText("12 tickets activos · 1 cerrados")).toBeInTheDocument();
    expect((await screen.findAllByText("Ticket 1"))[0]).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("si el reintento falla otra vez sigue el error", async () => {
    const user = userEvent.setup();
    ticketService.getMyTickets.mockRejectedValue({ friendlyMessage: "Fallo" });
    render(wrap(<MyTickets />));

    await user.click((await screen.findAllByRole("button", { name: "Reintentar" }))[0]);
    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE)).toHaveLength(2));

    expect((await screen.findAllByRole("button", { name: "Reintentar" }))[0]).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("si falla una tarjeta mantiene las otras cuentas y permite reintentar solo la que falló", async () => {
    const user = userEvent.setup();
    const ok = serve(ROWS);
    let failCard = true;
    ticketService.getMyTickets.mockImplementation((params) =>
      failCard && params.size === 1 && params.status === "CLOSED"
        ? Promise.reject({ friendlyMessage: "Fallo tarjeta" })
        : ok(params)
    );
    render(wrap(<MyTickets />));

    expect(await screen.findByText("Fallo tarjeta")).toBeInTheDocument();
    const stats = screen.getByRole("region", { name: "Estadísticas de tickets" });
    const card = (name) => within(stats).getByText(name).closest("article");
    await waitFor(() => expect(card("Abiertos")).toHaveTextContent("12"));
    expect(card("Cerrados")).toHaveTextContent("-");
    expect((await screen.findAllByText("Ticket 1"))[0]).toBeInTheDocument();
    expect((await screen.findAllByText("Cerrado 30"))[0]).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();

    failCard = false;
    const openRequests = () => ticketService.getMyTickets.mock.calls.filter(([p]) => p.size === 1 && p.status === "OPEN").length;
    const before = openRequests();
    await user.click(screen.getByRole("button", { name: "Reintentar contadores" }));

    await waitFor(() => expect(card("Cerrados")).toHaveTextContent("1"));
    expect(card("Abiertos")).toHaveTextContent("12");
    expect(openRequests()).toBe(before);
    expect(screen.queryByRole("button", { name: "Reintentar contadores" })).not.toBeInTheDocument();
  });

  it("si falla una página posterior avisa, la tabla afectada no muestra la página anterior y permite reintentar", async () => {
    const user = userEvent.setup();
    const ok = serve(ROWS);
    let failPage = true;
    ticketService.getMyTickets.mockImplementation((params) =>
      failPage && params.page === 1 && params.status === ACTIVE ? Promise.reject({ friendlyMessage: "Fallo página" }) : ok(params)
    );
    render(wrap(<MyTickets />));
    await screen.findAllByText("Ticket 1");
    const activeTable = () => screen.getByRole("region", { name: "Tabla de Tickets activos" });

    await user.click(within(activeTable()).getByRole("button", { name: "Go to page 2" }));

    expect(await screen.findByText("Fallo página")).toBeInTheDocument();
    expect(await within(activeTable()).findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(within(activeTable()).queryByText("Ticket 1")).not.toBeInTheDocument();
    expect(screen.getAllByText("Cerrado 30")[0]).toBeInTheDocument();

    failPage = false;
    await user.click(within(activeTable()).getByRole("button", { name: "Reintentar" }));

    expect((await within(activeTable()).findAllByText("Ticket 6"))[0]).toBeInTheDocument();
    expect(within(activeTable()).queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(within(activeTable()).getByRole("button", { name: "page 2" })).toHaveAttribute("aria-current", "page");
  });

  it("mientras se reintenta una página fallida la tabla sigue mostrando el error y no la página anterior", async () => {
    const user = userEvent.setup();
    const ok = serve(ROWS);
    const retry = deferred();
    let failPage = true;
    ticketService.getMyTickets.mockImplementation((params) => {
      if (params.page === 1 && params.status === ACTIVE) {
        return failPage ? Promise.reject({ friendlyMessage: "Fallo página" }) : retry.promise;
      }
      return ok(params);
    });
    render(wrap(<MyTickets />));
    await screen.findAllByText("Ticket 1");
    const activeTable = () => screen.getByRole("region", { name: "Tabla de Tickets activos" });

    await user.click(within(activeTable()).getByRole("button", { name: "Go to page 2" }));
    const retryButton = await within(activeTable()).findByRole("button", { name: "Reintentar" });
    failPage = false;
    await user.click(retryButton);

    await waitFor(() => expect(tableReqs("getMyTickets", ACTIVE).filter((p) => p.page === 1)).toHaveLength(2));
    expect(within(activeTable()).queryByText("Ticket 1")).not.toBeInTheDocument();
    expect(within(activeTable()).getByRole("button", { name: "Reintentar" })).toBeInTheDocument();

    await act(async () => retry.resolve(await ok({ page: 1, size: 5, status: ACTIVE })));

    expect((await within(activeTable()).findAllByText("Ticket 6"))[0]).toBeInTheDocument();
    expect(within(activeTable()).queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("un fallo de la lista anterior no muestra error en la lista nueva", async () => {
    const user = userEvent.setup();
    const assigned = deferred();
    ticketService.getAssignedTickets.mockImplementation(() => assigned.promise);
    ticketService.getAllTickets.mockImplementation(serve([makeTicket(11, "Global uno")]));
    render(
      wrap(
        <>
          <Link to="/all-tickets">ir todos</Link>
          <Routes>
            <Route path="/assigned" element={<MyTickets viewType="assigned" />} />
            <Route path="/all-tickets" element={<MyTickets viewType="all" />} />
          </Routes>
        </>,
        "/assigned"
      )
    );
    await user.click(screen.getByRole("link", { name: "ir todos" }));

    await act(async () => assigned.reject({ friendlyMessage: "Fallo asignados" }));

    expect((await screen.findAllByText("Global uno"))[0]).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByText("Fallo asignados")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });
});

describe("UsersPage y LabelsPage: error de carga", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("UsersPage solo muestra el error y se recupera al reintentar", async () => {
    const user = userEvent.setup();
    userService.getAllUsers.mockRejectedValueOnce({ friendlyMessage: "Fallo" });
    userService.getAllUsers.mockResolvedValue([
      { id: 1, name: "Ana Real", email: "ana@test.com", isActive: true },
    ]);
    render(wrap(<UsersPage />));

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expectErrorView();
    expect(screen.queryByText("Usuarios activos")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Crear Usuario/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect((await screen.findAllByText("Ana Real"))[0]).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });

  it("LabelsPage solo muestra el error y se recupera al reintentar", async () => {
    const user = userEvent.setup();
    labelService.getAllLabels.mockRejectedValueOnce({ friendlyMessage: "Fallo" });
    labelService.getAllLabels.mockResolvedValue([
      { id: 1, name: "Etiqueta Real", color: "#ff0000", active: true },
    ]);
    render(wrap(<LabelsPage />));

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expectErrorView();
    expect(screen.queryByText("Etiquetas activas")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nueva Etiqueta/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect((await screen.findAllByText("Etiqueta Real"))[0]).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
  });

  it("UsersPage: si falla la página 1 no hay usuarios parciales", async () => {
    userService.getAllUsers.mockImplementation((page) =>
      page === 0
        ? Promise.resolve(
            Array.from({ length: 20 }, (_, i) => ({ id: i, name: `Parcial ${i}`, email: `p${i}@t.com`, isActive: true }))
          )
        : Promise.reject({ friendlyMessage: "Fallo" })
    );
    render(wrap(<UsersPage />));

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText(/Parcial/)).not.toBeInTheDocument();
  });
});

describe("useProgressiveFetch: error", () => {
  const wrapper = ({ children }) => <SnackbarProvider>{children}</SnackbarProvider>;

  it("error es true si falla, descarta los datos parciales y se limpia al reintentar", async () => {
    let failSecondPage = true;
    const fetchFn = vi.fn(async (page) => {
      if (page === 0) return [{ id: 0 }, { id: 1 }];
      if (failSecondPage) throw new Error("boom");
      return [{ id: 2 }];
    });
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 2), { wrapper });

    await waitFor(() => expect(result.current.isSyncing).toBe(false));
    expect(result.current.error).toBe(true);
    expect(result.current.data).toEqual([]);

    failSecondPage = false;
    let pending;
    act(() => { pending = result.current.refetch(); });
    expect(result.current.error).toBe(false);
    await act(async () => { await pending; });

    expect(result.current.error).toBe(false);
    expect(result.current.data).toHaveLength(3);
  });

  it("error es false en una carga correcta", async () => {
    const fetchFn = vi.fn(async () => [{ id: 1 }]);
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 20), { wrapper });

    await waitFor(() => expect(result.current.isSyncing).toBe(false));
    expect(result.current.error).toBe(false);
    expect(result.current.data).toEqual([{ id: 1 }]);
  });

  it("un fallo de una ejecución superada no marca error", async () => {
    const first = deferred();
    const second = deferred();
    const fetchFn = vi.fn()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 20), { wrapper });

    act(() => { result.current.refetch(); });
    await act(async () => first.reject(new Error("vieja")));
    expect(result.current.error).toBe(false);
    await act(async () => second.resolve([{ id: 2 }]));

    expect(result.current.error).toBe(false);
    expect(result.current.data).toEqual([{ id: 2 }]);
  });
});

describe("useProgressiveFetch: refetch silencioso", () => {
  const wrapper = ({ children }) => <SnackbarProvider>{children}</SnackbarProvider>;

  it("silent conserva los datos y no activa loading hasta reemplazarlos", async () => {
    const second = deferred();
    const fetchFn = vi.fn()
      .mockResolvedValueOnce([{ id: 1 }])
      .mockImplementationOnce(() => second.promise);
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 20), { wrapper });
    await waitFor(() => expect(result.current.isSyncing).toBe(false));

    let pending;
    act(() => { pending = result.current.refetch({ silent: true }); });
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(false);
    expect(result.current.data).toEqual([{ id: 1 }]);

    await act(async () => { second.resolve([{ id: 2 }, { id: 3 }]); await pending; });
    expect(result.current.loading).toBe(false);
    expect(result.current.data).toEqual([{ id: 2 }, { id: 3 }]);
  });

  it("silent que falla conserva los datos antiguos", async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce([{ id: 1 }])
      .mockRejectedValueOnce({ friendlyMessage: "Fallo" });
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 20), { wrapper });
    await waitFor(() => expect(result.current.isSyncing).toBe(false));

    await act(async () => { await result.current.refetch({ silent: true }); });
    expect(result.current.data).toEqual([{ id: 1 }]);
    expect(result.current.loading).toBe(false);
  });

  it("silent que falla en un lote posterior conserva la lista antigua completa", async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }])
      .mockResolvedValueOnce([{ id: 1 }])
      .mockResolvedValueOnce([{ id: 10 }, { id: 11 }])
      .mockRejectedValueOnce({ friendlyMessage: "Fallo" });
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 2), { wrapper });
    await waitFor(() => expect(result.current.isSyncing).toBe(false));
    expect(result.current.data).toHaveLength(3);

    await act(async () => { await result.current.refetch({ silent: true }); });
    expect(result.current.data).toEqual([{ id: 1 }, { id: 2 }, { id: 1 }]);
    expect(result.current.error).toBe(false);
  });

  it("silent con una respuesta vacía reemplaza los datos por una lista vacía", async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce([{ id: 1 }])
      .mockResolvedValueOnce([]);
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 20), { wrapper });
    await waitFor(() => expect(result.current.isSyncing).toBe(false));

    await act(async () => { await result.current.refetch({ silent: true }); });
    expect(result.current.data).toEqual([]);
  });

  it("el refetch por defecto sigue vaciando los datos y mostrando loading", async () => {
    const second = deferred();
    const fetchFn = vi.fn()
      .mockResolvedValueOnce([{ id: 1 }])
      .mockImplementationOnce(() => second.promise);
    const { result } = renderHook(() => useProgressiveFetch(fetchFn, 20), { wrapper });
    await waitFor(() => expect(result.current.isSyncing).toBe(false));

    act(() => { result.current.refetch(); });
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toEqual([]);
    await act(async () => second.resolve([{ id: 2 }]));
    expect(result.current.data).toEqual([{ id: 2 }]);
  });
});

describe("LabelsPage: crear etiqueta", () => {
  const makeLabel = (id, name) => ({ id, name, color: "#ff0000", active: true });
  const manyLabels = Array.from({ length: 7 }, (_, i) => makeLabel(i + 1, `Etiqueta ${i + 1}`));
  const SUCCESS = "¡Etiqueta creada con éxito!";

  const openAndSave = async (user, name = "Nueva") => {
    await user.click(await screen.findByRole("button", { name: /Nueva Etiqueta/ }));
    await user.type(await screen.findByRole("textbox", { name: "Nombre de la etiqueta" }), name);
    await user.click(screen.getByRole("button", { name: "Guardar Etiqueta" }));
  };

  const searchBox = () => screen.getAllByPlaceholderText("Buscar etiqueta...")[0];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra el éxito sin pantalla de carga ni formulario y luego la nueva etiqueta", async () => {
    const user = userEvent.setup();
    const refresh = deferred();
    labelService.getAllLabels.mockResolvedValueOnce([makeLabel(1, "Existente")]);
    labelService.getAllLabels.mockImplementationOnce(() => refresh.promise);
    labelService.createLabel.mockResolvedValue({});
    render(wrap(<LabelsPage />));

    await user.click(await screen.findByRole("button", { name: /Nueva Etiqueta/ }));
    await user.type(await screen.findByRole("textbox", { name: "Nombre de la etiqueta" }), "Nueva");
    screen.getByRole("button", { name: "Guardar Etiqueta" }).focus();
    await user.keyboard("{Enter}");

    expect(await screen.findByText(SUCCESS)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Nombre de la etiqueta" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar Etiqueta" })).not.toBeInTheDocument();

    await act(async () => refresh.resolve([makeLabel(1, "Existente"), makeLabel(2, "Nueva")]));
    expect(screen.getByText(SUCCESS)).toBeInTheDocument();
    expect((await screen.findAllByText("Nueva"))[0]).toBeInTheDocument();
  });

  it("conserva el texto de búsqueda y el filtro tras crear", async () => {
    const user = userEvent.setup();
    const initial = [makeLabel(1, "Bug uno"), makeLabel(2, "Otra cosa")];
    const refresh = deferred();
    labelService.getAllLabels.mockResolvedValueOnce(initial);
    labelService.getAllLabels.mockImplementationOnce(() => refresh.promise);
    labelService.createLabel.mockResolvedValue({});
    render(wrap(<LabelsPage />));

    await screen.findAllByText("Bug uno");
    await user.type(searchBox(), "Bug");
    await openAndSave(user);
    expect(await screen.findByText(SUCCESS)).toBeInTheDocument();
    await act(async () => refresh.resolve([...initial, makeLabel(3, "Nueva")]));

    expect(searchBox()).toHaveValue("Bug");
    expect(screen.getAllByText("Bug uno")[0]).toBeInTheDocument();
    expect(screen.queryByText("Otra cosa")).not.toBeInTheDocument();
  });

  it("mantiene la página actual tras crear", async () => {
    const user = userEvent.setup();
    labelService.getAllLabels.mockResolvedValueOnce(manyLabels);
    labelService.getAllLabels.mockResolvedValueOnce([...manyLabels, makeLabel(8, "Nueva")]);
    labelService.createLabel.mockResolvedValue({});
    render(wrap(<LabelsPage />));

    await user.click(await screen.findByRole("button", { name: "Go to page 2" }));
    expect(screen.getByRole("button", { name: "page 2" })).toHaveAttribute("aria-current", "page");

    await openAndSave(user);
    expect(await screen.findByText(SUCCESS)).toBeInTheDocument();
    await waitFor(() => expect(labelService.getAllLabels).toHaveBeenCalledTimes(2));

    // The open dialog hides the page from the accessibility tree.
    expect(screen.getByRole("button", { name: "page 2", hidden: true })).toHaveAttribute("aria-current", "page");
  });

  it("cambiar la búsqueda vuelve a la página 1", async () => {
    const user = userEvent.setup();
    labelService.getAllLabels.mockResolvedValue(manyLabels);
    render(wrap(<LabelsPage />));

    await user.click(await screen.findByRole("button", { name: "Go to page 2" }));
    await user.type(searchBox(), "Etiqueta");

    expect(screen.getByRole("button", { name: "page 1" })).toHaveAttribute("aria-current", "page");
  });

  it("el diálogo se cierra solo a los 1,5 s y al reabrir el formulario está vacío", async () => {
    const user = userEvent.setup();
    labelService.getAllLabels.mockResolvedValue([makeLabel(1, "Existente")]);
    labelService.createLabel.mockResolvedValue({});
    render(wrap(<LabelsPage />));

    await openAndSave(user);
    expect(await screen.findByText(SUCCESS)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), { timeout: 4000 });

    await new Promise((r) => setTimeout(r, 400));
    await user.click(screen.getByRole("button", { name: /Nueva Etiqueta/ }));
    expect(await screen.findByRole("textbox", { name: "Nombre de la etiqueta" })).toHaveValue("");
    expect(screen.queryByText(SUCCESS)).not.toBeInTheDocument();
  }, 10000);

  it("cerrar el éxito cerca del plazo cancela el cierre automático pendiente", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const onClose = vi.fn();
      render(wrap(<CreateLabelModal open onClose={onClose} onCreate={async () => {}} onError={() => {}} />));

      await user.type(screen.getByRole("textbox", { name: "Nombre de la etiqueta" }), "Nueva");
      await user.click(screen.getByRole("button", { name: "Guardar Etiqueta" }));
      expect(await screen.findByText(SUCCESS)).toBeInTheDocument();

      // Close 100 ms before the 1.5 s auto-close; the delayed reset (200 ms) would only run after it.
      await act(async () => { vi.advanceTimersByTime(1400); });
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledTimes(1);

      await act(async () => { vi.advanceTimersByTime(400); });
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("se puede crear y cerrar la pantalla de éxito solo con el teclado", async () => {
    const user = userEvent.setup();
    labelService.getAllLabels.mockResolvedValue([makeLabel(1, "Existente")]);
    labelService.createLabel.mockResolvedValue({});
    render(wrap(<LabelsPage />));
    await screen.findByRole("button", { name: /Nueva Etiqueta/ });

    await user.keyboard("{Tab}");
    while (document.activeElement.textContent !== "Nueva Etiqueta") await user.keyboard("{Tab}");
    await user.keyboard("{Enter}");
    const field = await screen.findByRole("textbox", { name: "Nombre de la etiqueta" });
    while (document.activeElement !== field) await user.keyboard("{Tab}");
    await user.keyboard("Nueva");
    while (document.activeElement.textContent !== "Guardar Etiqueta") await user.keyboard("{Tab}");
    await user.keyboard("{Enter}");

    expect(await screen.findByText(SUCCESS)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("dialog")).toContainElement(document.activeElement));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("si createLabel falla, el formulario sigue con el error y no se refresca la lista", async () => {
    const user = userEvent.setup();
    labelService.getAllLabels.mockResolvedValue([makeLabel(1, "Existente")]);
    labelService.createLabel.mockRejectedValue({ friendlyMessage: "Nombre duplicado" });
    render(wrap(<LabelsPage />));

    await openAndSave(user);

    expect((await screen.findAllByText("Nombre duplicado"))[0]).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nombre de la etiqueta" })).toBeInTheDocument();
    expect(screen.queryByText(SUCCESS)).not.toBeInTheDocument();
    expect(labelService.getAllLabels).toHaveBeenCalledTimes(1);
  });

  it("si falla el refresco tras crear, se ve el éxito, el aviso de error y la lista antigua", async () => {
    const user = userEvent.setup();
    labelService.getAllLabels.mockResolvedValueOnce([makeLabel(1, "Existente")]);
    labelService.getAllLabels.mockRejectedValueOnce({ friendlyMessage: "Fallo al refrescar" });
    labelService.createLabel.mockResolvedValue({});
    render(wrap(<LabelsPage />));

    await openAndSave(user);

    expect(await screen.findByText(SUCCESS)).toBeInTheDocument();
    expect(await screen.findByText("Fallo al refrescar")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    expect(screen.getAllByText("Existente")[0]).toBeInTheDocument();
  });
});

describe("useLabelForm: temporizador de cierre", () => {
  it("no programa el cierre si se desmonta antes de que termine la creación", async () => {
    vi.useFakeTimers();
    try {
      const create = deferred();
      const onClose = vi.fn();
      const { result, unmount } = renderHook(() => useLabelForm({ onSuccess: () => create.promise }));

      let pending;
      act(() => { pending = result.current.handleSubmit(onClose); });
      unmount();
      await act(async () => { create.resolve(); await pending; });
      await act(async () => { vi.advanceTimersByTime(2000); });

      expect(onClose).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("el cierre automático se cancela al reiniciar el formulario", async () => {
    vi.useFakeTimers();
    try {
      const onClose = vi.fn();
      const { result } = renderHook(() => useLabelForm({ onSuccess: async () => {} }));

      await act(async () => { await result.current.handleSubmit(onClose); });
      act(() => { result.current.reset(); });
      await act(async () => { vi.advanceTimersByTime(2000); });

      expect(onClose).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
