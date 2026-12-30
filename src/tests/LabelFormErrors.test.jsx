import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import CreateLabelModal from "../components/labels/CreateLabelModal.jsx";
import EditLabelModal from "../components/labels/EditLabelModal.jsx";

vi.mock("react-colorful", () => ({ HexColorPicker: () => <div /> }));

const badRequest = (errores) => ({
  response: { status: 400, data: { status: 400, mensaje: "Datos no válidos", errores } },
  friendlyMessage: "Datos no válidos",
});

const cases = [
  [
    "crear",
    (fail, onClose) => <CreateLabelModal open onClose={onClose} onCreate={fail} onError={vi.fn()} />,
    "Guardar Etiqueta",
  ],
  [
    "editar",
    (fail, onClose) => (
      <EditLabelModal open onClose={onClose} label={{ id: 1, name: "Bug", color: "#ff0000" }} onEdit={fail} onError={vi.fn()} />
    ),
    "Guardar Cambios",
  ],
];

describe.each(cases)("Etiquetas (%s): errores del servidor", (_, build, saveName) => {
  const nameBox = () => screen.getByRole("textbox", { name: "Nombre de la etiqueta" });

  const run = async (error) => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<ThemeProvider theme={theme}>{build(vi.fn().mockRejectedValue(error), onClose)}</ThemeProvider>);
    await user.type(nameBox(), "Nueva");
    await user.click(screen.getByRole("button", { name: saveName }));
    return { user, onClose };
  };

  beforeEach(() => vi.clearAllMocks());

  it("muestra errores.name bajo el campo, lo marca inválido y mantiene el modal", async () => {
    const { onClose } = await run(badRequest({ name: "Nombre duplicado" }));

    expect(await screen.findByText("Nombre duplicado")).toBeInTheDocument();
    expect(nameBox()).toHaveAttribute("aria-invalid", "true");
    expect(nameBox()).toHaveAccessibleDescription("Nombre duplicado");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("escribir en el nombre borra el error", async () => {
    const { user } = await run(badRequest({ name: "Nombre duplicado" }));
    await screen.findByText("Nombre duplicado");

    await user.type(nameBox(), "x");

    expect(screen.queryByText("Nombre duplicado")).not.toBeInTheDocument();
    expect(nameBox()).not.toHaveAttribute("aria-invalid", "true");
  });

  it("sin errores sigue mostrando el friendlyMessage", async () => {
    await run({ response: { status: 500 }, friendlyMessage: "Fallo del servidor" });

    expect(await screen.findByText("Fallo del servidor")).toBeInTheDocument();
  });
});
