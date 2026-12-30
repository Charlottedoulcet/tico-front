import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import CreateLabelModal from "../components/labels/CreateLabelModal.jsx";

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const setup = (onCreate) => {
  const onClose = vi.fn();
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={theme}>
      <CreateLabelModal open onClose={onClose} onCreate={onCreate} />
    </ThemeProvider>
  );
  return { user, onClose };
};

const nameBox = () => screen.getByRole("textbox", { name: "Nombre de la etiqueta" });

describe("CreateLabelModal: Enter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Enter en el nombre envía una vez con los datos", async () => {
    const onCreate = vi.fn().mockResolvedValue({});
    const { user } = setup(onCreate);
    await user.type(nameBox(), "Urgente{Enter}");

    expect(await screen.findByText("¡Etiqueta creada con éxito!")).toBeInTheDocument();
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith({ name: "Urgente", color: "#f28a2e" });
  });

  it("Enter mientras se envía no manda una segunda petición", async () => {
    const pending = deferred();
    const onCreate = vi.fn(() => pending.promise);
    const { user } = setup(onCreate);
    await user.type(nameBox(), "Urgente{Enter}");
    await user.type(nameBox(), "{Enter}");
    expect(onCreate).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve({}));
  });

  it("tras el éxito Enter no envía otra vez", async () => {
    const onCreate = vi.fn().mockResolvedValue({});
    const { user } = setup(onCreate);
    await user.type(nameBox(), "Urgente{Enter}");
    await screen.findByText("¡Etiqueta creada con éxito!");
    await user.keyboard("{Enter}");
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("Enter con un error del servidor muestra el error y mantiene el diálogo", async () => {
    const onCreate = vi.fn().mockRejectedValue(Object.assign(new Error("x"), { friendlyMessage: "Nombre duplicado" }));
    const { user, onClose } = setup(onCreate);
    await user.type(nameBox(), "Urgente{Enter}");

    expect(await screen.findByText("Nombre duplicado")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(nameBox()).toHaveValue("Urgente");
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar Etiqueta" })).toBeEnabled());
  });
});
