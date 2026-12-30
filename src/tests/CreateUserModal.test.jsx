import React, { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import CreateUserModal from "../components/users/CreateUserModal.jsx";
import EditUserModal from "../components/users/EditUserModal.jsx";

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const badRequest = (errores) => ({
  response: { status: 400, data: { status: 400, mensaje: "Datos no válidos", errores } },
  friendlyMessage: "Datos no válidos",
});

const ALL_ERRORS = { name: "Error nombre", email: "Error email", roles: "Error rol" };

const setup = (onCreate, props = {}) => {
  const onClose = vi.fn();
  const onError = vi.fn();
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={theme}>
      <CreateUserModal open onClose={onClose} onCreate={onCreate} onError={onError} {...props} />
    </ThemeProvider>
  );
  return { user, onClose, onError };
};

const nameBox = () => screen.getByRole("textbox", { name: "Nombre" });
const emailBox = () => screen.getByRole("textbox", { name: "Email" });
const createButton = () => screen.getByRole("button", { name: "Crear Usuario" });

const fill = async (user) => {
  await user.type(nameBox(), "Ana");
  await user.type(emailBox(), "ana@test.com");
};

describe("CreateUserModal: envío", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mientras onCreate está pendiente: un solo envío, botón ocupado y Cancelar desactivado", async () => {
    const pending = deferred();
    const onCreate = vi.fn(() => pending.promise);
    const { user, onClose } = setup(onCreate);
    await fill(user);

    const button = createButton();
    await user.dblClick(button);

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Crear Usuario" })).toBe(button);
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();

    await act(async () => pending.resolve());
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("mientras onCreate está pendiente no se puede cerrar con el icono, el fondo ni Escape", async () => {
    const pending = deferred();
    const onCreate = vi.fn(() => pending.promise);
    const { user, onClose } = setup(onCreate);
    await fill(user);
    await user.click(createButton());

    await user.click(screen.getByTestId("CloseIcon"));
    await user.click(document.querySelector(".MuiBackdrop-root"));
    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
    expect(nameBox()).toHaveValue("Ana");

    await act(async () => pending.resolve());
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("tras el éxito cierra una vez, reinicia el formulario y deja el botón libre", async () => {
    const onCreate = vi.fn().mockResolvedValue({});
    const { user, onClose, onError } = setup(onCreate);
    await fill(user);
    await user.click(createButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ name: "Ana", email: "ana@test.com" }));
    expect(onError).not.toHaveBeenCalled();
    expect(nameBox()).toHaveValue("");
    expect(emailBox()).toHaveValue("");
    expect(createButton()).toBeEnabled();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});

describe("CreateUserModal: Enter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([["nombre", nameBox], ["email", emailBox]])("Enter en el campo %s envía una vez con los datos", async (_n, box) => {
    const onCreate = vi.fn().mockResolvedValue({});
    const { user, onClose } = setup(onCreate);
    await fill(user);
    await user.type(box(), "{Enter}");

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ name: "Ana", email: "ana@test.com" }));
  });

  it("Enter mientras hay un envío pendiente no envía otra vez", async () => {
    const pending = deferred();
    const onCreate = vi.fn(() => pending.promise);
    const { user } = setup(onCreate);
    await fill(user);
    await user.type(nameBox(), "{Enter}");
    await user.type(nameBox(), "{Enter}");
    expect(onCreate).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
  });

  it("Enter con un error del servidor muestra los errores y mantiene el diálogo abierto", async () => {
    const onCreate = vi.fn().mockRejectedValue(badRequest(ALL_ERRORS));
    const { user, onClose } = setup(onCreate);
    await fill(user);
    await user.type(emailBox(), "{Enter}");

    expect(await screen.findByText("Error nombre")).toBeInTheDocument();
    expect(screen.getByText("Error email")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(nameBox()).toHaveValue("Ana");
  });
});

describe("CreateUserModal: errores del servidor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("un 400 con errores muestra cada mensaje en su campo, sin snackbar y conservando los valores", async () => {
    const onCreate = vi.fn().mockRejectedValue(badRequest(ALL_ERRORS));
    const { user, onError, onClose } = setup(onCreate);
    await fill(user);
    await user.click(createButton());

    expect(await screen.findByText("Error nombre")).toBeInTheDocument();
    expect(screen.getByText("Error email")).toBeInTheDocument();
    expect(screen.getByText("Error rol")).toBeInTheDocument();
    expect(nameBox()).toHaveAttribute("aria-invalid", "true");
    expect(emailBox()).toHaveAttribute("aria-invalid", "true");
    expect(nameBox()).toHaveAccessibleDescription("Error nombre");
    expect(emailBox()).toHaveAccessibleDescription("Error email");
    const roleBox = screen.getByRole("combobox", { name: "Rol" });
    expect(roleBox).toHaveAttribute("aria-invalid", "true");
    expect(roleBox).toHaveAccessibleDescription("Error rol");
    expect(onError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(nameBox()).toHaveValue("Ana");
    expect(emailBox()).toHaveValue("ana@test.com");
  });

  it.each([
    ["409", { response: { status: 409, data: { status: 409, mensaje: "Email ya existe" } }, friendlyMessage: "Email ya existe" }],
    ["500", { response: { status: 500, data: { status: 500, mensaje: "Error" } }, friendlyMessage: "Error" }],
    ["red", { message: "Network Error", friendlyMessage: "Sin conexión" }],
    ["400 con errores vacío", badRequest({})],
  ])("error %s: llama a onError, mantiene el modal y no muestra helperText", async (_, error) => {
    const onCreate = vi.fn().mockRejectedValue(error);
    const { user, onError, onClose } = setup(onCreate);
    await fill(user);
    await user.click(createButton());

    await waitFor(() => expect(onError).toHaveBeenCalledWith(error));
    expect(onClose).not.toHaveBeenCalled();
    expect(nameBox()).toHaveValue("Ana");
    expect(emailBox()).toHaveValue("ana@test.com");
    expect(nameBox()).not.toHaveAttribute("aria-invalid", "true");
    expect(nameBox()).toHaveAccessibleDescription("");
    expect(emailBox()).toHaveAccessibleDescription("");
    const roleBox = screen.getByRole("combobox", { name: "Rol" });
    expect(roleBox).not.toHaveAttribute("aria-invalid", "true");
    expect(roleBox).toHaveAccessibleDescription("");
  });

  it("ignora claves desconocidas de errores y no falla", async () => {
    const onCreate = vi.fn().mockRejectedValue(badRequest({ otro: "Campo raro", name: "Error nombre" }));
    const { user } = setup(onCreate);
    await fill(user);
    await user.click(createButton());

    expect(await screen.findByText("Error nombre")).toBeInTheDocument();
    expect(screen.queryByText("Campo raro")).not.toBeInTheDocument();
  });

  it("tras un fallo el botón se activa de nuevo y reintentar llama otra vez a onCreate", async () => {
    const onCreate = vi
      .fn()
      .mockRejectedValueOnce(badRequest(ALL_ERRORS))
      .mockResolvedValueOnce({});
    const { user, onClose } = setup(onCreate);
    await fill(user);
    await user.click(createButton());

    await screen.findByText("Error nombre");
    expect(createButton()).toBeEnabled();
    expect(createButton()).not.toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeEnabled();

    await user.click(createButton());
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onCreate).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Error nombre")).not.toBeInTheDocument();
  });

  it("escribir en un campo borra solo el mensaje de ese campo", async () => {
    const onCreate = vi.fn().mockRejectedValue(badRequest(ALL_ERRORS));
    const { user } = setup(onCreate);
    await fill(user);
    await user.click(createButton());
    await screen.findByText("Error nombre");

    await user.type(nameBox(), "x");

    expect(screen.queryByText("Error nombre")).not.toBeInTheDocument();
    expect(nameBox()).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Error email")).toBeInTheDocument();
    expect(screen.getByText("Error rol")).toBeInTheDocument();
  });

  it("Cancelar y reabrir no deja errores ni valores antiguos", async () => {
    const onCreate = vi.fn().mockRejectedValue(badRequest(ALL_ERRORS));
    const Harness = () => {
      const [open, setOpen] = useState(true);
      return (
        <ThemeProvider theme={theme}>
          <button onClick={() => setOpen(true)}>Abrir</button>
          <CreateUserModal open={open} onClose={() => setOpen(false)} onCreate={onCreate} onError={vi.fn()} />
        </ThemeProvider>
      );
    };
    const user = userEvent.setup();
    render(<Harness />);
    await fill(user);
    await user.click(createButton());
    await screen.findByText("Error nombre");

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Abrir" }));

    expect(await screen.findByRole("textbox", { name: "Nombre" })).toHaveValue("");
    expect(emailBox()).toHaveValue("");
    expect(screen.queryByText("Error nombre")).not.toBeInTheDocument();
    expect(screen.queryByText("Error email")).not.toBeInTheDocument();
    expect(screen.queryByText("Error rol")).not.toBeInTheDocument();
  });
});

describe("EditUserModal: errores del servidor", () => {
  const editUser = { id: 1, name: "Ana", email: "ana@test.com", roles: ["EMPLOYEE"], isActive: true };

  const setupEdit = (onEdit) => {
    const onClose = vi.fn();
    const onError = vi.fn();
    const user = userEvent.setup();
    const Harness = () => {
      const [open, setOpen] = useState(true);
      return (
        <ThemeProvider theme={theme}>
          <button onClick={() => setOpen(true)}>Abrir</button>
          <EditUserModal
            open={open}
            onClose={() => {
              onClose();
              setOpen(false);
            }}
            onEdit={onEdit}
            onError={onError}
            onNeedsReassign={vi.fn()}
            user={editUser}
          />
        </ThemeProvider>
      );
    };
    render(<Harness />);
    return { user, onClose, onError };
  };
  const save = () => screen.getByRole("button", { name: "Guardar Cambios" });

  it("un 400 con errores muestra cada mensaje en su campo, sin snackbar y conservando valores", async () => {
    const { user, onError, onClose } = setupEdit(vi.fn().mockRejectedValue(badRequest(ALL_ERRORS)));
    await fill(user);
    await user.click(save());

    expect(await screen.findByText("Error nombre")).toBeInTheDocument();
    expect(nameBox()).toHaveAttribute("aria-invalid", "true");
    expect(nameBox()).toHaveAccessibleDescription("Error nombre");
    expect(emailBox()).toHaveAccessibleDescription("Error email");
    expect(screen.getByRole("combobox", { name: "Rol" })).toHaveAccessibleDescription("Error rol");
    expect(onError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(nameBox()).toHaveValue("Ana");
    expect(emailBox()).toHaveValue("ana@test.com");
  });

  it("escribir en un campo borra solo su error; cerrar y reabrir no deja errores", async () => {
    const { user } = setupEdit(vi.fn().mockRejectedValue(badRequest(ALL_ERRORS)));
    await user.click(save());
    await screen.findByText("Error nombre");

    await user.type(nameBox(), "x");
    expect(screen.queryByText("Error nombre")).not.toBeInTheDocument();
    expect(screen.getByText("Error email")).toBeInTheDocument();
    expect(screen.getByText("Error rol")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Abrir" }));
    await screen.findByRole("textbox", { name: "Nombre" });
    expect(screen.queryByText("Error email")).not.toBeInTheDocument();
    expect(screen.queryByText("Error rol")).not.toBeInTheDocument();
  });

  it("cambiar de usuario borra los errores y un envío tardío del anterior no los aplica", async () => {
    const pending = deferred();
    const onEdit = vi.fn().mockReturnValueOnce(pending.promise);
    const other = { id: 2, name: "Luis", email: "luis@test.com", roles: ["EMPLOYEE"], isActive: true };
    const ui = (u) => (
      <ThemeProvider theme={theme}>
        <EditUserModal open onClose={vi.fn()} onEdit={onEdit} onError={vi.fn()} onNeedsReassign={vi.fn()} user={u} />
      </ThemeProvider>
    );
    const user = userEvent.setup();
    const { rerender } = render(ui(editUser));
    await user.click(save());
    rerender(ui(other));
    await act(async () => pending.reject(badRequest(ALL_ERRORS)));

    expect(screen.queryByText("Error nombre")).not.toBeInTheDocument();
    expect(nameBox()).toHaveValue("Luis");

    onEdit.mockRejectedValueOnce(badRequest(ALL_ERRORS));
    await user.click(save());
    await screen.findByText("Error nombre");
    rerender(ui(editUser));
    expect(screen.queryByText("Error nombre")).not.toBeInTheDocument();
    expect(screen.queryByText("Error email")).not.toBeInTheDocument();
  });

  it("un error sin errores llama a onError y no muestra errores de campo", async () => {
    const error = { response: { status: 500, data: { mensaje: "Error" } }, friendlyMessage: "Error" };
    const { user, onError } = setupEdit(vi.fn().mockRejectedValue(error));
    await user.click(save());

    await waitFor(() => expect(onError).toHaveBeenCalledWith(error));
    expect(nameBox()).not.toHaveAttribute("aria-invalid", "true");
    expect(document.querySelector(".MuiFormHelperText-root")).toBeNull();
  });
});

describe("EditUserModal: sin errores de servidor", () => {
  it("no muestra helperText ni estado de error en sus campos", () => {
    render(
      <ThemeProvider theme={theme}>
        <EditUserModal
          open
          onClose={vi.fn()}
          onEdit={vi.fn()}
          onError={vi.fn()}
          onNeedsReassign={vi.fn()}
          user={{ id: 1, name: "Ana", email: "ana@test.com", roles: ["EMPLOYEE"], isActive: true }}
        />
      </ThemeProvider>
    );

    for (const name of ["Nombre", "Email"]) {
      const box = screen.getByRole("textbox", { name });
      expect(box).not.toHaveAttribute("aria-invalid", "true");
      expect(box).toHaveAccessibleDescription("");
    }
    const roleBox = screen.getByRole("combobox", { name: "Rol" });
    expect(roleBox).not.toHaveAttribute("aria-invalid", "true");
    expect(roleBox).toHaveAccessibleDescription("");
    expect(document.querySelector(".MuiFormHelperText-root")).toBeNull();
  });
});
