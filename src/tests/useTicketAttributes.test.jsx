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
  version: 5,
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

    expect(ticketService.removeLabel).toHaveBeenCalledWith(10, 7, 5);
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

    expect(ticketService.changePriority).toHaveBeenCalledWith(10, "HIGH", 5);
    expect(ticketService.assignLabels).toHaveBeenCalledWith(10, [1], 5);
    expect(ticketService.removeLabel).toHaveBeenCalledWith(10, 7, 5);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(await screen.findAllByText(SUCCESS_TEXT)).toHaveLength(1);
    expect(screen.queryByText(ERROR_TEXT)).not.toBeInTheDocument();
  });

  it("si una petición falla (no 409) intenta las demás, espera a que acaben, refresca, muestra solo el error y no lanza", async () => {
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
    await waitFor(() => expect(ticketService.removeLabel).toHaveBeenCalledWith(10, 7, 5));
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

  it("envía prioridad, altas y bajas una tras otra, cada una con la versión devuelta por la anterior", async () => {
    const order = [];
    const slow = deferred();
    ticketService.changePriority.mockImplementation(() => {
      order.push("priority");
      return slow.promise;
    });
    ticketService.assignLabels.mockImplementation(async () => {
      order.push("add");
      return [{ version: 8 }];
    });
    ticketService.removeLabel.mockImplementation(async () => {
      order.push("remove");
      return { version: 9 };
    });
    const { result } = await setup();
    act(() => {
      result.current.setFormData((prev) => ({ ...prev, priority: "HIGH" }));
      result.current.addLabel("Nueva");
    });
    act(() => result.current.removeLabel("Vieja"));

    let outcome;
    act(() => {
      outcome = result.current.confirmUpdate();
    });
    await act(async () => { await Promise.resolve(); });
    // Nothing else starts while the first call is pending.
    expect(order).toEqual(["priority"]);
    expect(ticketService.changePriority).toHaveBeenCalledWith(10, "HIGH", 5);

    await act(async () => slow.resolve({ version: 6 }));
    await act(() => outcome);

    expect(order).toEqual(["priority", "add", "remove"]);
    expect(ticketService.assignLabels).toHaveBeenCalledWith(10, [1], 6);
    expect(ticketService.removeLabel).toHaveBeenCalledWith(10, 7, 8);
  });

  it("encadena la versión entre varias altas de etiqueta", async () => {
    labelService.getActiveLabels.mockResolvedValue([ACTIVE, OLD_ACTIVE, THIRD]);
    ticketService.assignLabels.mockImplementation(async (_t, ids) => [{ version: 20 + ids[0] }]);
    const { result } = await setup();
    act(() => {
      result.current.addLabel("Nueva");
      result.current.addLabel("Tercera");
    });

    await act(() => result.current.confirmUpdate());

    expect(ticketService.assignLabels).toHaveBeenNthCalledWith(1, 10, [1], 5);
    expect(ticketService.assignLabels).toHaveBeenNthCalledWith(2, 10, [3], 21);
  });

  it("en un 409 muestra el aviso, no envía más llamadas y no refresca", async () => {
    labelService.getActiveLabels.mockResolvedValue([ACTIVE, OLD_ACTIVE, THIRD]);
    ticketService.assignLabels.mockRejectedValue({ response: { status: 409 }, friendlyMessage: "otro" });
    const { result, onRefresh } = await setup();
    act(() => {
      result.current.addLabel("Nueva");
      result.current.addLabel("Tercera");
    });
    act(() => result.current.removeLabel("Vieja"));

    await act(() => result.current.confirmUpdate());

    expect(await screen.findByText("El ticket ha cambiado. Recárgalo antes de guardar.")).toBeInTheDocument();
    expect(screen.queryByText(ERROR_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByText(SUCCESS_TEXT)).not.toBeInTheDocument();
    expect(ticketService.assignLabels).toHaveBeenCalledTimes(1);
    expect(ticketService.removeLabel).not.toHaveBeenCalled();
    expect(onRefresh).not.toHaveBeenCalled();
    expect(result.current.formData.priority).toBe("MEDIUM");
    expect(result.current.formData.labels.map((l) => l.name)).toEqual(["Actual", "Nueva", "Tercera"]);
  });

  it("un 409 tras guardar la prioridad no envía las etiquetas ni refresca", async () => {
    ticketService.removeLabel.mockRejectedValue({ response: { status: 409 } });
    const { result, onRefresh } = await setup();
    act(() => {
      result.current.setFormData((prev) => ({ ...prev, priority: "HIGH" }));
    });
    act(() => result.current.removeLabel("Vieja"));

    await act(() => result.current.confirmUpdate());

    expect(ticketService.changePriority).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("El ticket ha cambiado. Recárgalo antes de guardar.")).toBeInTheDocument();
    expect(onRefresh).not.toHaveBeenCalled();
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
