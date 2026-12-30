import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import { SnackbarProvider } from "notistack";
import theme from "../styles/theme.js";
import UsersPage from "../pages/UsersPage.jsx";
import DeactivateUserModal from "../components/users/DeactivateUserModal.jsx";

vi.mock("../services/userService", () => ({
  userService: {
    getAllUsers: vi.fn(),
    updateUser: vi.fn(),
    toggleUserActive: vi.fn(),
    deactivateUser: vi.fn(),
  },
}));

import { userService } from "../services/userService";

const ana = { id: 1, name: "Ana", email: "ana@x.com", roles: ["ROLE_EMPLOYEE"], isActive: true, deactivated: false, openTickets: 3 };
const bea = { id: 2, name: "Bea", email: "bea@x.com", roles: ["ROLE_EMPLOYEE"], isActive: true, deactivated: false, openTickets: 2 };
const root = { id: 3, name: "Root", email: "root@x.com", roles: ["ROLE_ADMIN"], isActive: true, deactivated: false, openTickets: 1 };
const free = { id: 4, name: "Free", email: "free@x.com", roles: ["ROLE_EMPLOYEE"], isActive: true, deactivated: false, openTickets: 0 };

const wrap = (ui) => (
  <ThemeProvider theme={theme}>
    <SnackbarProvider>{ui}</SnackbarProvider>
  </ThemeProvider>
);

const renderModal = (user) => {
  const onDeactivate = vi.fn().mockResolvedValue();
  const onClose = vi.fn();
  const ui = (u, open = true) => wrap(
    <DeactivateUserModal open={open} onClose={onClose} onDeactivate={onDeactivate} user={u} />
  );
  const utils = render(ui(user));
  return { onDeactivate, onClose, ui, ...utils };
};

const confirmBtn = (name) => screen.getByRole("button", { name });

describe("DeactivateUserModal", () => {
  it("sin tickets muestra el texto sin comillas", () => {
    renderModal(free);
    const text = screen.getByText(/Este usuario no tiene tickets activos/);
    expect(text).toHaveTextContent("Este usuario no tiene tickets activos. Puedes desactivarlo directamente.");
    expect(text.textContent).not.toContain('"');
    expect(confirmBtn("Desactivar usuario")).toBeInTheDocument();
  });

  it("el botón del empleado sigue al checkbox y sin marcarlo envía null", async () => {
    const user = userEvent.setup();
    const { onDeactivate } = renderModal(ana);
    expect(confirmBtn("Desactivar usuario")).toBeInTheDocument();
    const box = screen.getByRole("checkbox");
    await user.click(box);
    expect(confirmBtn("Reasignar y desactivar")).toBeInTheDocument();
    await user.click(box);
    expect(confirmBtn("Desactivar usuario")).toBeInTheDocument();
    await user.click(confirmBtn("Desactivar usuario"));
    expect(onDeactivate).toHaveBeenCalledWith(1, null);
  });

  it("al cambiar de empleado se reinicia checkbox, email y error", async () => {
    const user = userEvent.setup();
    const { ui, rerender } = renderModal(ana);
    await user.click(screen.getByRole("checkbox"));
    await user.click(confirmBtn("Reasignar y desactivar"));
    expect(screen.getByText(/Introduce el email/)).toBeInTheDocument();
    await user.type(screen.getByRole("textbox"), "jefe@x.com");
    rerender(ui(ana, false));
    rerender(ui(bea, true));
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText(/Introduce el email/)).not.toBeInTheDocument();
    expect(confirmBtn("Desactivar usuario")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("admin con tickets: botón fijo y email vacío muestra un error en línea sin petición", async () => {
    const user = userEvent.setup();
    const { onDeactivate } = renderModal(root);
    await user.click(confirmBtn("Reasignar y desactivar"));
    expect(screen.getAllByText(/Introduce el email/)).toHaveLength(1);
    expect(onDeactivate).not.toHaveBeenCalled();
  });

  it("se puede usar solo con teclado", async () => {
    const user = userEvent.setup();
    const { onDeactivate } = renderModal(ana);
    await user.tab();
    await user.tab(); // el primer foco es el botón de cerrar del diálogo
    expect(screen.getByRole("checkbox")).toHaveFocus();
    await user.keyboard(" ");
    expect(screen.getByRole("checkbox")).toBeChecked();
    await user.tab();
    expect(screen.getByRole("textbox")).toHaveFocus();
    await user.keyboard("jefe@x.com");
    await user.tab();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await user.tab();
    expect(confirmBtn("Reasignar y desactivar")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onDeactivate).toHaveBeenCalledWith(1, "jefe@x.com");
  });
});

describe("UsersPage: desactivar usuarios", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userService.getAllUsers.mockResolvedValue([ana, bea]);
    userService.updateUser.mockResolvedValue({});
    userService.deactivateUser.mockResolvedValue({});
    userService.toggleUserActive.mockResolvedValue({});
  });

  const openReassign = async (user, role = "Administrador") => {
    render(wrap(<UsersPage />));
    const edit = await screen.findAllByRole("button", { name: "EDITAR" });
    await user.click(edit[0]);
    const dialog = await screen.findByRole("dialog");
    const name = within(dialog).getByRole("textbox", { name: "Nombre" });
    const email = within(dialog).getByRole("textbox", { name: "Email" });
    await user.clear(name);
    await user.type(name, "Ana Nueva");
    await user.clear(email);
    await user.type(email, "nueva@x.com");
    await user.click(within(dialog).getByRole("combobox", { name: "Rol" }));
    await user.click(await screen.findByRole("option", { name: role }));
    await user.click(within(dialog).getByRole("combobox", { name: "Estado" }));
    await user.click(await screen.findByRole("option", { name: "Inactivo" }));
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    await screen.findByText(/Este empleado reportó|Este administrador tiene/);
  };

  const confirmReassign = async (user) => {
    const dialog = screen.getByRole("dialog");
    const box = within(dialog).queryByRole("checkbox");
    if (box) await user.click(box);
    await user.type(within(dialog).getByRole("textbox"), "jefe@x.com");
    await user.click(within(dialog).getByRole("button", { name: "Reasignar y desactivar" }));
  };

  it("conserva las ediciones: actualiza y luego desactiva con el email", async () => {
    const user = userEvent.setup();
    await openReassign(user);
    await confirmReassign(user);
    await waitFor(() => expect(userService.deactivateUser).toHaveBeenCalledWith(1, "jefe@x.com"));
    expect(userService.updateUser).toHaveBeenCalledWith(1, {
      name: "Ana Nueva", email: "nueva@x.com", roles: ["ADMIN"],
    });
    expect(userService.toggleUserActive).not.toHaveBeenCalled();
    expect(userService.updateUser.mock.invocationCallOrder[0])
      .toBeLessThan(userService.deactivateUser.mock.invocationCallOrder[0]);
    expect(await screen.findAllByText(/actualizado|desactivado/)).toHaveLength(1);
  });

  it("al cancelar no se envía nada", async () => {
    const user = userEvent.setup();
    await openReassign(user);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));
    expect(userService.updateUser).not.toHaveBeenCalled();
    expect(userService.deactivateUser).not.toHaveBeenCalled();
  });

  it("si falla la desactivación hay un solo error y el modal sigue abierto", async () => {
    const user = userEvent.setup();
    userService.deactivateUser.mockRejectedValue({ friendlyMessage: "Fallo al desactivar" });
    await openReassign(user);
    await confirmReassign(user);
    expect(await screen.findAllByText("Fallo al desactivar")).toHaveLength(1);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByRole("textbox")).toHaveValue("jefe@x.com");
  });

  it("si falla la actualización hay un solo error, no se desactiva y el modal sigue abierto", async () => {
    const user = userEvent.setup();
    userService.updateUser.mockRejectedValue({ friendlyMessage: "Fallo al guardar" });
    await openReassign(user);
    await confirmReassign(user);
    expect(await screen.findAllByText("Fallo al guardar")).toHaveLength(1);
    expect(userService.deactivateUser).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByRole("textbox")).toHaveValue("jefe@x.com");
  });

  it("si falla la desactivación tras guardar, la lista muestra lo guardado y se informa una sola vez", async () => {
    const user = userEvent.setup();
    userService.deactivateUser.mockRejectedValue({ friendlyMessage: "Fallo al desactivar" });
    await openReassign(user);
    await confirmReassign(user);
    expect(await screen.findAllByText("Fallo al desactivar")).toHaveLength(1);
    expect(userService.updateUser).toHaveBeenCalledTimes(1);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));
    expect((await screen.findAllByText("Ana Nueva")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("nueva@x.com").length).toBeGreaterThan(0);
    expect(screen.queryByText("ana@x.com")).not.toBeInTheDocument();
    expect(screen.getAllByText("Administrador").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Fallo al desactivar")).toHaveLength(1);
  });

  it("una página posterior de la carga en curso no deshace lo guardado", async () => {
    const user = userEvent.setup();
    userService.deactivateUser.mockRejectedValue({ friendlyMessage: "Fallo al desactivar" });
    const firstPage = [ana, ...Array.from({ length: 19 }, (_, i) => ({ ...bea, id: 100 + i, name: `Bea ${i}`, email: `b${i}@x.com` }))];
    let releaseSecondPage;
    userService.getAllUsers.mockImplementation((page) => (
      page === 0 ? Promise.resolve(firstPage) : new Promise((resolve) => { releaseSecondPage = resolve; })
    ));
    await openReassign(user);
    await confirmReassign(user);
    expect(await screen.findAllByText("Fallo al desactivar")).toHaveLength(1);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText(/Sincronizando usuarios/)).toBeInTheDocument();
    releaseSecondPage([root]);
    expect(await screen.findByText(/Administra los empleados/)).toBeInTheDocument();
    expect(screen.getAllByText("Ana Nueva").length).toBeGreaterThan(0);
    expect(screen.queryByText("ana@x.com")).not.toBeInTheDocument();
  });

  it("usa el rol pendiente: un empleado pasado a admin debe indicar el email", async () => {
    const user = userEvent.setup();
    await openReassign(user, "Administrador");
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Reasignar y desactivar" }));
    expect(within(dialog).getAllByText(/Introduce el email/)).toHaveLength(1);
    expect(userService.deactivateUser).not.toHaveBeenCalled();
  });

  it("usa el rol pendiente: un admin pasado a empleado puede desactivar sin email", async () => {
    const user = userEvent.setup();
    userService.getAllUsers.mockResolvedValue([root]);
    await openReassign(user, "Empleado");
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("checkbox")).not.toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: "Desactivar usuario" }));
    await waitFor(() => expect(userService.deactivateUser).toHaveBeenCalledWith(3, null));
  });
});
