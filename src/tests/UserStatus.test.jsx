import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import { SnackbarProvider } from "notistack";
import theme from "../styles/theme.js";
import UsersPage from "../pages/UsersPage.jsx";
import UserCardMobile from "../components/users/UserCardMobile.jsx";

vi.mock("../services/userService", () => ({
  userService: {
    getAllUsers: vi.fn(),
    updateUser: vi.fn(),
    toggleUserActive: vi.fn(),
    deactivateUser: vi.fn(),
  },
}));

import { userService } from "../services/userService";

const make = (id, name, extra) => ({
  id, name, email: `${name.toLowerCase()}@x.com`, roles: ["ROLE_EMPLOYEE"], openTickets: 0, ...extra,
});
const activa = make(1, "Activa", { isActive: true, deactivated: false });
const baja = make(2, "Baja", { isActive: true, deactivated: true });
const pendiente = make(3, "Pendiente", { isActive: false, deactivated: false });
const conTickets = make(4, "Ocupada", { isActive: true, deactivated: false, openTickets: 2 });

const wrap = (ui) => (
  <ThemeProvider theme={theme}>
    <SnackbarProvider>{ui}</SnackbarProvider>
  </ThemeProvider>
);

const sectionOf = (title) => screen.getByText(title).closest(".MuiPaper-root");

const openEdit = async (user, name) => {
  const cards = await screen.findAllByRole("article");
  const card = cards.find((c) => within(c).queryAllByText(name).length > 0);
  await user.click(within(card).getByRole("button", { name: "EDITAR" }));
  return screen.findByRole("dialog");
};

const choose = async (user, dialog, option) => {
  await user.click(within(dialog).getByRole("combobox", { name: "Estado" }));
  await user.click(await screen.findByRole("option", { name: option }));
};

describe("estado de usuario: listas y chips", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userService.getAllUsers.mockResolvedValue([activa, baja, pendiente]);
    userService.updateUser.mockResolvedValue({});
    userService.toggleUserActive.mockResolvedValue({});
  });

  it("reparte activos, desactivados y pendientes, también tras remontar (AC1-AC4)", async () => {
    const first = render(wrap(<UsersPage />));
    await screen.findAllByRole("article");
    const check = () => {
      const active = within(sectionOf("Usuarios activos"));
      const inactive = within(sectionOf("Usuarios inactivos"));
      expect(active.getAllByText("Activa").length).toBeGreaterThan(0);
      expect(active.queryAllByText("Baja")).toHaveLength(0);
      expect(active.queryAllByText("Pendiente")).toHaveLength(0);
      expect(inactive.getAllByText("Baja").length).toBeGreaterThan(0);
      expect(inactive.getAllByText("Pendiente").length).toBeGreaterThan(0);
      expect(inactive.queryAllByText("Activa")).toHaveLength(0);
      const cards = inactive.getAllByRole("article");
      const bajaCard = cards.find((c) => within(c).queryAllByText("Baja").length > 0);
      const pendCard = cards.find((c) => within(c).queryAllByText("Pendiente").length > 0);
      expect(within(bajaCard).getByText("Inactivo")).toBeInTheDocument();
      expect(within(pendCard).getByText("Pendiente de activación")).toBeInTheDocument();
      expect(within(pendCard).queryAllByText("Inactivo")).toHaveLength(0);
    };
    check();
    first.unmount();
    render(wrap(<UsersPage />));
    await screen.findAllByRole("article");
    check();
  });

  it("la tabla de escritorio muestra los mismos chips (AC1, AC3, AC4)", async () => {
    render(wrap(<UsersPage />));
    await screen.findAllByRole("article");
    const rowOf = (name) => screen.getAllByRole("row").find((r) => within(r).queryAllByText(name).length > 0);
    expect(within(rowOf("Baja")).getByText("Inactivo")).toBeInTheDocument();
    expect(within(rowOf("Pendiente")).getByText("Pendiente de activación")).toBeInTheDocument();
    expect(within(rowOf("Pendiente")).queryAllByText("Inactivo")).toHaveLength(0);
    expect(within(rowOf("Activa")).getByText("Activo")).toBeInTheDocument();
  });

  it("UserCardMobile usa el estado real (AC2, AC4)", () => {
    render(wrap(
      <>
        <UserCardMobile user={baja} onEdit={vi.fn()} />
        <UserCardMobile user={pendiente} onEdit={vi.fn()} />
      </>
    ));
    const [b, p] = screen.getAllByRole("article");
    expect(within(b).getByText("Inactivo")).toBeInTheDocument();
    expect(within(p).getByText("Pendiente de activación")).toBeInTheDocument();
    expect(within(p).queryAllByText("Inactivo")).toHaveLength(0);
  });
});

describe("estado de usuario: diálogo de edición", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userService.getAllUsers.mockResolvedValue([activa, baja, pendiente, conTickets]);
    userService.updateUser.mockResolvedValue({});
    userService.toggleUserActive.mockResolvedValue({});
    userService.deactivateUser.mockResolvedValue({});
  });

  it.each([
    ["Activa", "Activo"],
    ["Baja", "Inactivo"],
    ["Pendiente", "Pendiente de activación"],
  ])("muestra el estado real de %s como %s (AC5)", async (name, label) => {
    const user = userEvent.setup();
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, name);
    expect(within(dialog).getByRole("combobox", { name: "Estado" })).toHaveTextContent(label);
  });

  it.each(["Activa", "Baja", "Pendiente"])("guardar sin tocar el estado de %s no hace toggle (AC6)", async (name) => {
    const user = userEvent.setup();
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, name);
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    await waitFor(() => expect(userService.updateUser).toHaveBeenCalledTimes(1));
    expect(userService.toggleUserActive).not.toHaveBeenCalled();
  });

  it("activar un desactivado hace update y un toggle, y la lista se recarga (AC7, AC10)", async () => {
    const user = userEvent.setup();
    userService.getAllUsers.mockResolvedValueOnce([baja]).mockResolvedValue([{ ...baja, deactivated: false }]);
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, "Baja");
    await choose(user, dialog, "Activo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    await waitFor(() => expect(userService.toggleUserActive).toHaveBeenCalledTimes(1));
    expect(userService.toggleUserActive).toHaveBeenCalledWith(2);
    expect(userService.updateUser.mock.invocationCallOrder[0])
      .toBeLessThan(userService.toggleUserActive.mock.invocationCallOrder[0]);
    await waitFor(() => {
      expect(within(sectionOf("Usuarios activos")).getAllByText("Baja").length).toBeGreaterThan(0);
    });
    expect(within(sectionOf("Usuarios inactivos")).queryAllByText("Baja")).toHaveLength(0);
  });

  it("desactivar un activo sin tickets hace un toggle (AC8)", async () => {
    const user = userEvent.setup();
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, "Activa");
    await choose(user, dialog, "Inactivo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    await waitFor(() => expect(userService.toggleUserActive).toHaveBeenCalledTimes(1));
  });

  it("desactivar un activo con tickets abre la reasignación (AC8)", async () => {
    const user = userEvent.setup();
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, "Ocupada");
    await choose(user, dialog, "Inactivo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    expect(await screen.findByRole("button", { name: /Reasignar y desactivar|Desactivar usuario/ })).toBeInTheDocument();
    expect(userService.toggleUserActive).not.toHaveBeenCalled();
  });

  it("pendiente: elegir Inactivo desactiva con un toggle (supuesto)", async () => {
    const user = userEvent.setup();
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, "Pendiente");
    await choose(user, dialog, "Inactivo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    await waitFor(() => expect(userService.toggleUserActive).toHaveBeenCalledTimes(1));
  });

  it("pendiente: elegir Activo guarda sin toggle (supuesto)", async () => {
    const user = userEvent.setup();
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, "Pendiente");
    await choose(user, dialog, "Activo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    await waitFor(() => expect(userService.updateUser).toHaveBeenCalledTimes(1));
    expect(userService.toggleUserActive).not.toHaveBeenCalled();
  });

  it("el select de estado se usa con teclado y conserva su nombre (AC9)", async () => {
    const user = userEvent.setup();
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, "Baja");
    within(dialog).getByRole("combobox", { name: "Estado" }).focus();
    await user.keyboard("{Enter}");
    await user.keyboard("{ArrowUp}{Enter}");
    expect(within(dialog).getByRole("combobox", { name: "Estado" })).toHaveTextContent("Activo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    await waitFor(() => expect(userService.toggleUserActive).toHaveBeenCalledTimes(1));
  });

  it("si falla el guardado el diálogo sigue abierto y se avisa (AC11)", async () => {
    const user = userEvent.setup();
    userService.toggleUserActive.mockRejectedValue({ friendlyMessage: "Fallo al activar" });
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, "Baja");
    await choose(user, dialog, "Activo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    expect(await screen.findByText("Fallo al activar")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("si falla updateUser el diálogo sigue abierto, se avisa y no hay toggle (AC11)", async () => {
    const user = userEvent.setup();
    userService.updateUser.mockRejectedValue({ friendlyMessage: "Fallo al guardar" });
    render(wrap(<UsersPage />));
    const dialog = await openEdit(user, "Baja");
    await choose(user, dialog, "Activo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Cambios" }));
    expect(await screen.findByText("Fallo al guardar")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(userService.toggleUserActive).not.toHaveBeenCalled();
  });
});
