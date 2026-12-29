import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, waitFor, renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import { SnackbarProvider } from "notistack";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import MyTickets from "../pages/MyTickets.jsx";
import UsersPage from "../pages/UsersPage.jsx";
import LabelsPage from "../pages/LabelsPage.jsx";
import { useProgressiveFetch } from "../hooks/useProgressiveFetch.js";
import LoadError from "../components/common/LoadError.jsx";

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

describe("MyTickets: error de carga", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["default", "getMyTickets", "Mis tickets"],
    ["assigned", "getAssignedTickets", "Tickets Asignados"],
    ["all", "getAllTickets", "Todos los tickets"],
  ])("vista %s: solo muestra el error si falla la página 0", async (viewType, method, title) => {
    ticketService[method].mockRejectedValue({ friendlyMessage: "Fallo" });
    render(wrap(<MyTickets viewType={viewType} />));

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expectErrorView();
    expect(screen.queryByText(/tickets activos/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Estadísticas de tickets" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: title })).not.toBeInTheDocument();
    expect(screen.queryByText("Abiertos")).not.toBeInTheDocument();
  });

  it("si falla la página 1 no queda ningún dato parcial", async () => {
    const fullPage = Array.from({ length: 20 }, (_, i) => makeTicket(100 + i, `Parcial ${i}`));
    ticketService.getMyTickets.mockImplementation((page) =>
      page === 0 ? Promise.resolve(fullPage) : Promise.reject({ friendlyMessage: "Fallo" })
    );
    render(wrap(<MyTickets />));

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expectErrorView();
    expect(screen.queryByText(/Parcial/)).not.toBeInTheDocument();
    expect(screen.queryByText(/tickets activos/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Estadísticas de tickets" })).not.toBeInTheDocument();
  });

  it("Reintentar muestra la carga, vuelve a pedir los datos y muestra los reales", async () => {
    const user = userEvent.setup();
    ticketService.getMyTickets.mockRejectedValueOnce({ friendlyMessage: "Fallo" });
    const retry = deferred();
    ticketService.getMyTickets.mockImplementationOnce(() => retry.promise);
    render(wrap(<MyTickets />));

    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(ticketService.getMyTickets).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();

    await act(async () => retry.resolve([makeTicket(1, "Real uno")]));
    expect(await screen.findByText("1 tickets activos · 0 cerrados")).toBeInTheDocument();
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("si el reintento falla otra vez sigue el error", async () => {
    const user = userEvent.setup();
    ticketService.getMyTickets.mockRejectedValue({ friendlyMessage: "Fallo" });
    render(wrap(<MyTickets />));

    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(ticketService.getMyTickets).toHaveBeenCalledTimes(2));

    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expectErrorView();
    expect(screen.queryByText(/tickets activos/)).not.toBeInTheDocument();
  });

  it("un fallo de la lista anterior no muestra error en la lista nueva", async () => {
    const user = userEvent.setup();
    const assigned = deferred();
    const all = deferred();
    ticketService.getAssignedTickets.mockImplementation(() => assigned.promise);
    ticketService.getAllTickets.mockImplementation(() => all.promise);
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
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();

    await act(async () => all.resolve([makeTicket(11, "Global uno")]));
    expect(await screen.findAllByText("Global uno")).not.toHaveLength(0);
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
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
