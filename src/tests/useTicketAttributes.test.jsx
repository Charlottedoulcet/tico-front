import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, screen, waitFor } from "@testing-library/react";
import { SnackbarProvider } from "notistack";

vi.mock("../services/ticketService", () => ({
  ticketService: {
    changePriority: vi.fn(),
    assignLabels: vi.fn(),
    removeLabel: vi.fn(),
  },
}));

vi.mock("../services/labelService", () => ({
  labelService: { getActiveLabels: vi.fn() },
}));

import { useTicketAttributes } from "../hooks/useTicketAttributes";
import { ticketService } from "../services/ticketService";
import { labelService } from "../services/labelService";

const ERROR_TEXT = "No se han podido guardar todos los cambios.";
const SUCCESS_TEXT = "Atributos actualizados con éxito";

const ACTIVE = { id: 1, name: "Nueva", isActive: true };
const INACTIVE = { id: 7, name: "Vieja", isActive: false };
const OLD_ACTIVE = { id: 2, name: "Actual", isActive: true };
const THIRD = { id: 3, name: "Tercera", isActive: true };

const ticket = {
  id: 10,
  priority: "MEDIUM",
  labels: [INACTIVE, OLD_ACTIVE],
};

const wrapper = ({ children }) => <SnackbarProvider>{children}</SnackbarProvider>;

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const setup = async (onRefresh = vi.fn().mockResolvedValue()) => {
  const hook = renderHook((props) => useTicketAttributes(props), {
    wrapper,
    initialProps: { ticket, onRefresh },
  });
  // The form is filled by the reset-on-ticket-change logic, so give the hook a new ticket object.
  hook.rerender({ ticket: { ...ticket }, onRefresh });
  await waitFor(() => expect(hook.result.current.availableLabels.length).toBeGreaterThanOrEqual(2));
  return { ...hook, onRefresh };
};

describe("useTicketAttributes.confirmUpdate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    labelService.getActiveLabels.mockResolvedValue([ACTIVE, OLD_ACTIVE]);
    ticketService.changePriority.mockResolvedValue({});
    ticketService.assignLabels.mockResolvedValue([{}]);
    ticketService.removeLabel.mockResolvedValue({});
  });

  it("quita una etiqueta inactiva con el id de la propia etiqueta del ticket y avisa del éxito", async () => {
    const { result } = await setup();
    act(() => result.current.removeLabel("Vieja"));

    await act(() => result.current.confirmUpdate());

    expect(ticketService.removeLabel).toHaveBeenCalledWith(10, 7);
    expect(await screen.findByText(SUCCESS_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(ERROR_TEXT)).not.toBeInTheDocument();
  });

  it("si todo se guarda, avisa del éxito una vez, refresca una vez y no muestra error", async () => {
    const { result, onRefresh } = await setup();
    act(() => {
      result.current.setFormData((prev) => ({ ...prev, priority: "HIGH" }));
      result.current.addLabel("Nueva");
    });
    act(() => result.current.removeLabel("Vieja"));

    await act(() => result.current.confirmUpdate());

    expect(ticketService.changePriority).toHaveBeenCalledWith(10, "HIGH");
    expect(ticketService.assignLabels).toHaveBeenCalledWith(10, [1]);
    expect(ticketService.removeLabel).toHaveBeenCalledWith(10, 7);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(await screen.findAllByText(SUCCESS_TEXT)).toHaveLength(1);
    expect(screen.queryByText(ERROR_TEXT)).not.toBeInTheDocument();
  });

  it("si una petición falla, espera a las demás, refresca, muestra solo el error y no lanza", async () => {
    const slow = deferred();
    ticketService.changePriority.mockRejectedValue({ friendlyMessage: "otro texto" });
    ticketService.removeLabel.mockReturnValue(slow.promise);
    const { result, onRefresh } = await setup();
    act(() => {
      result.current.setFormData((prev) => ({ ...prev, priority: "HIGH" }));
    });
    act(() => result.current.removeLabel("Vieja"));

    let finished = false;
    let outcome;
    act(() => {
      outcome = result.current.confirmUpdate().then(
        () => { finished = true; return "ok"; },
        () => { finished = true; return "threw"; }
      );
    });
    await act(async () => { await Promise.resolve(); });
    expect(finished).toBe(false);
    expect(onRefresh).not.toHaveBeenCalled();

    await act(async () => slow.resolve({}));
    expect(await outcome).toBe("ok");

    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(SUCCESS_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByText("otro texto")).not.toBeInTheDocument();
    expect(result.current.isUpdating).toBe(false);
  });

  it("con dos etiquetas añadidas, si una falla espera a que termine la otra antes de refrescar", async () => {
    const slow = deferred();
    labelService.getActiveLabels.mockResolvedValue([ACTIVE, OLD_ACTIVE, THIRD]);
    ticketService.assignLabels.mockImplementation((_ticketId, ids) =>
      ids[0] === ACTIVE.id ? Promise.reject(new Error("fallo")) : slow.promise
    );
    const { result, onRefresh } = await setup();
    act(() => {
      result.current.addLabel("Nueva");
      result.current.addLabel("Tercera");
    });

    let finished = false;
    let outcome;
    act(() => {
      outcome = result.current.confirmUpdate().then(() => { finished = true; });
    });
    await act(async () => { await Promise.resolve(); });

    expect(ticketService.assignLabels).toHaveBeenCalledWith(10, [1]);
    expect(ticketService.assignLabels).toHaveBeenCalledWith(10, [3]);
    expect(finished).toBe(false);
    expect(onRefresh).not.toHaveBeenCalled();

    await act(async () => slow.resolve({}));
    await outcome;

    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(SUCCESS_TEXT)).not.toBeInTheDocument();
    expect(result.current.isUpdating).toBe(false);
  });

  it("si no se conoce el id de una etiqueta añadida, muestra el error y no el éxito", async () => {
    const { result, onRefresh } = await setup();
    act(() => result.current.addLabel("Desconocida"));

    await act(() => result.current.confirmUpdate());

    expect(ticketService.assignLabels).not.toHaveBeenCalled();
    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(SUCCESS_TEXT)).not.toBeInTheDocument();
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("si falla el refresco tras guardar, mantiene el error y no muestra éxito", async () => {
    const { result } = await setup(vi.fn().mockRejectedValue(new Error("refresh")));
    act(() => result.current.removeLabel("Vieja"));

    await act(() => result.current.confirmUpdate());

    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(SUCCESS_TEXT)).not.toBeInTheDocument();
    expect(result.current.isUpdating).toBe(false);
  });
});
