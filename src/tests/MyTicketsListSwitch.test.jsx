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

const assignedTickets = [makeTicket(1, "Asignado uno")];
const allTickets = [
  makeTicket(11, "Global uno"),
  makeTicket(12, "Global dos", { assignedToId: null, assignedToName: null }),
  makeTicket(13, "Global tres", { status: "CLOSED" }),
];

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
            <Route path="/assigned" element={<MyTickets viewType="assigned" />} />
            <Route path="/all-tickets" element={<MyTickets viewType="all" />} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );

const flush = () => act(async () => { await Promise.resolve(); });

describe("MyTickets: cambio rápido entre listas", () => {
  let assigned;
  let all;

  beforeEach(() => {
    vi.clearAllMocks();
    assigned = deferred();
    all = deferred();
    ticketService.getAssignedTickets.mockImplementation(() => assigned.promise);
    ticketService.getAllTickets.mockImplementation(() => all.promise);
  });

  it("muestra solo los tickets de all-tickets si la petición de asignados resuelve la última", async () => {
    const user = userEvent.setup();
    renderPage("/assigned");
    await user.click(screen.getByRole("link", { name: "ir todos" }));

    await act(async () => all.resolve(allTickets));
    await act(async () => assigned.resolve(assignedTickets));

    expect(await screen.findAllByText("Global uno")).not.toHaveLength(0);
    expect(screen.queryByText("Asignado uno")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Todos los tickets" })).toBeInTheDocument();
  });

  it("muestra solo los tickets de all-tickets si la petición de asignados resuelve primero", async () => {
    const user = userEvent.setup();
    renderPage("/assigned");
    await user.click(screen.getByRole("link", { name: "ir todos" }));

    await act(async () => assigned.resolve(assignedTickets));
    expect(screen.queryByText("Asignado uno")).not.toBeInTheDocument();
    await act(async () => all.resolve(allTickets));

    expect(await screen.findAllByText("Global uno")).not.toHaveLength(0);
    expect(screen.queryByText("Asignado uno")).not.toBeInTheDocument();
  });

  it("las tarjetas y los contadores corresponden solo a la lista visible", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await user.click(screen.getByRole("link", { name: "ir asignados" }));

    await act(async () => assigned.resolve(assignedTickets));
    await act(async () => all.resolve(allTickets));

    expect(await screen.findByText("1 tickets activos · 0 cerrados")).toBeInTheDocument();
    const stats = screen.getByRole("region", { name: "Estadísticas de tickets" });
    const abiertos = within(stats).getByText("Abiertos").closest("article");
    const cerrados = within(stats).getByText("Cerrados").closest("article");
    expect(abiertos).toHaveTextContent("1");
    expect(cerrados).toHaveTextContent("0");
    expect(within(stats).queryByText("Sin asignar")).not.toBeInTheDocument();
  });

  it("no muestra snackbar de error si falla una petición superada", async () => {
    const user = userEvent.setup();
    renderPage("/assigned");
    await user.click(screen.getByRole("link", { name: "ir todos" }));

    await act(async () => assigned.reject({ friendlyMessage: "Fallo asignados" }));
    await act(async () => all.resolve(allTickets));

    expect(await screen.findAllByText("Global uno")).not.toHaveLength(0);
    expect(screen.queryByText("Fallo asignados")).not.toBeInTheDocument();
  });

  it("muestra el snackbar de error si falla la petición de la lista actual", async () => {
    const user = userEvent.setup();
    renderPage("/assigned");
    await user.click(screen.getByRole("link", { name: "ir todos" }));

    await act(async () => assigned.resolve(assignedTickets));
    await act(async () => all.reject({ friendlyMessage: "Fallo todos" }));

    expect(await screen.findByText("Fallo todos")).toBeInTheDocument();
  });

  it("mantiene el indicador de carga hasta que termina la lista actual", async () => {
    const user = userEvent.setup();
    renderPage("/assigned");
    await user.click(screen.getByRole("link", { name: "ir todos" }));

    await act(async () => assigned.resolve(assignedTickets));

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.queryByText("Asignado uno")).not.toBeInTheDocument();

    await act(async () => all.resolve(allTickets));
    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
  });

  it("mantiene el aviso de sincronización cuando termina una ejecución superada", async () => {
    const user = userEvent.setup();
    const page2 = deferred();
    const fullPage = Array.from({ length: 20 }, (_, i) => makeTicket(100 + i, `Global ${i}`));
    ticketService.getAllTickets.mockImplementation((page) =>
      page === 0 ? Promise.resolve(fullPage) : page2.promise
    );
    renderPage("/assigned");
    await user.click(screen.getByRole("link", { name: "ir todos" }));

    expect(await screen.findByText(/Sincronizando/)).toBeInTheDocument();
    await act(async () => assigned.resolve([]));
    await flush();

    expect(screen.getByText(/Sincronizando/)).toBeInTheDocument();
    await act(async () => page2.resolve([]));
    await waitFor(() => expect(screen.queryByText(/Sincronizando/)).not.toBeInTheDocument());
  });
});

describe("MyTickets: aislamiento de orden y búsqueda entre listas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ticketService.getAssignedTickets.mockResolvedValue(assignedTickets);
    ticketService.getAllTickets.mockResolvedValue(allTickets);
  });

  const sortSelect = () => screen.getByRole("combobox");

  it("restablece 'Más recientes' al pasar de all-tickets a asignados", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await screen.findAllByText("Global uno");

    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Mayor prioridad" }));
    expect(sortSelect()).toHaveTextContent("Mayor prioridad");

    await user.click(screen.getByRole("link", { name: "ir asignados" }));
    await screen.findAllByText("Asignado uno");

    expect(sortSelect()).toHaveTextContent("Más recientes");
  });

  it("'Sin asignar' elegido en all-tickets no filtra la lista de asignados", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await screen.findAllByText("Global uno");

    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Sin asignar" }));

    await user.click(screen.getByRole("link", { name: "ir asignados" }));

    expect(await screen.findAllByText("Asignado uno")).not.toHaveLength(0);
  });

  it("al volver a una lista empieza con el orden por defecto", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await screen.findAllByText("Global uno");
    await user.click(sortSelect());
    await user.click(await screen.findByRole("option", { name: "Mayor prioridad" }));

    await user.click(screen.getByRole("link", { name: "ir asignados" }));
    await screen.findAllByText("Asignado uno");
    await user.click(screen.getByRole("link", { name: "ir todos" }));
    await screen.findAllByText("Global uno");

    expect(sortSelect()).toHaveTextContent("Más recientes");
  });

  it("la búsqueda escrita en una lista está vacía en la otra", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await screen.findAllByText("Global uno");
    await user.type(screen.getByPlaceholderText("Buscar ID o título..."), "Global");

    await user.click(screen.getByRole("link", { name: "ir asignados" }));
    await screen.findAllByText("Asignado uno");

    expect(screen.getByPlaceholderText("Buscar ID o título...")).toHaveValue("");
  });

  it("el selector de orden se puede usar con teclado tras cambiar de lista", async () => {
    const user = userEvent.setup();
    renderPage("/all-tickets");
    await screen.findAllByText("Global uno");
    await user.click(screen.getByRole("link", { name: "ir asignados" }));
    await screen.findAllByText("Asignado uno");

    // Focus is on the clicked link; tab through the next link and the search box.
    await user.tab();
    await user.tab();
    await user.tab();
    expect(sortSelect()).toHaveFocus();
    await user.keyboard("{Enter}");
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowDown}{Enter}");

    await waitFor(() => expect(sortSelect()).toHaveTextContent("Más antiguos"));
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
