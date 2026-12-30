import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import { SnackbarProvider } from "notistack";
import theme from "../styles/theme.js";
import DataTable from "../components/common/DataTable.jsx";
import UsersTable from "../components/users/UsersTable.jsx";
import LabelTable from "../components/labels/LabelTable.jsx";
import TableToolbar from "../components/common/TableToolbar.jsx";
import DeactivateUserModal from "../components/users/DeactivateUserModal.jsx";
import AuthCodeForm from "../components/auth/AuthCodeForm.jsx";

const wrap = (ui, path = "/") => (
  <ThemeProvider theme={theme}>
    <SnackbarProvider>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </SnackbarProvider>
  </ThemeProvider>
);

const columns = [{ header: "Nombre", renderCell: (r) => r.name }];
const mobile = (r) => <p key={r.id}>{r.name}</p>;

describe("DataTable: estado vacío", () => {
  it("sin datos muestra 'No hay resultados' en escritorio y en móvil", () => {
    render(wrap(<DataTable columns={columns} data={[]} mobileRenderer={mobile} />));
    expect(screen.getAllByText("No hay resultados")).toHaveLength(2);
  });

  it("usa el texto personalizado de emptyMessage", () => {
    render(wrap(<DataTable columns={columns} data={[]} mobileRenderer={mobile} emptyMessage="Aún no tienes tickets" />));
    expect(screen.getAllByText("Aún no tienes tickets").length).toBeGreaterThan(0);
    expect(screen.queryByText("No hay resultados")).not.toBeInTheDocument();
  });

  it("mientras carga no lo muestra", () => {
    render(wrap(<DataTable columns={columns} data={[]} mobileRenderer={mobile} loading />));
    expect(screen.queryByText("No hay resultados")).not.toBeInTheDocument();
  });

  it("con datos no lo muestra", () => {
    render(wrap(<DataTable columns={columns} data={[{ id: 1, name: "Ana" }]} mobileRenderer={mobile} />));
    expect(screen.queryByText("No hay resultados")).not.toBeInTheDocument();
  });
});

const users = [
  { id: 1, name: "Ana", email: "ana@x.com", roles: ["ROLE_EMPLOYEE"], isActive: true, deactivated: false, openTickets: 1 },
  { id: 2, name: "Root", email: "root@x.com", roles: ["ROLE_ADMIN"], isActive: true, deactivated: false, openTickets: 0 },
];

describe("búsquedas sin resultado", () => {
  it("la lista de usuarios muestra el mensaje", async () => {
    const user = userEvent.setup();
    render(wrap(<UsersTable users={users} onEdit={vi.fn()} />));
    expect(screen.queryByText("No hay resultados")).not.toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /Buscar por nombre/ }), "zzzz");
    expect(screen.getAllByText("No hay resultados").length).toBeGreaterThan(0);
  });

  it("la lista de etiquetas muestra el mensaje", async () => {
    const user = userEvent.setup();
    const labels = [{ id: 1, name: "Bug", color: "#ff0000", openTickets: 1 }];
    render(wrap(<LabelTable title="Etiquetas" labels={labels} showFilter />));
    await user.type(screen.getByRole("textbox"), "zzzz");
    expect(screen.getAllByText("No hay resultados").length).toBeGreaterThan(0);
  });
});

describe("filtro de rol", () => {
  it("tiene etiqueta visible 'Rol' también con 'Todos' y se maneja con teclado", async () => {
    const user = userEvent.setup();
    render(wrap(<UsersTable users={users} onEdit={vi.fn()} />));
    const combo = screen.getByRole("combobox", { name: "Rol" });
    expect(screen.getAllByText("Rol").some((el) => el.tagName === "LABEL")).toBe(true);
    combo.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Administrador" }));
    expect(screen.getByRole("combobox", { name: "Rol" })).toHaveTextContent("Administrador");
  });

  it("el orden de tickets conserva su nombre por defecto 'Filtrar'", () => {
    render(
      wrap(
        <TableToolbar
          title="T"
          showFilter
          onSearchChange={() => {}}
          onSortChange={() => {}}
          sortOptions={[{ value: "a", label: "A" }]}
          sortOption="a"
        />
      )
    );
    expect(screen.getByRole("combobox", { name: "Filtrar" })).toBeInTheDocument();
  });
});

describe("DeactivateUserModal: textos", () => {
  const renderModal = (u) =>
    render(wrap(<DeactivateUserModal open onClose={vi.fn()} onDeactivate={vi.fn()} user={u} />));
  const admin = { id: 3, name: "Root", email: "root@x.com", roles: ["ROLE_ADMIN"], isActive: true, deactivated: false };
  const emp = { id: 1, name: "Ana", email: "ana@x.com", roles: ["ROLE_EMPLOYEE"], isActive: true, deactivated: false };

  it("admin con 1 ticket: singular, 'otro administrador' y email con nombre", () => {
    renderModal({ ...admin, openTickets: 1 });
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/\b1 ticket pendiente\b(?!s)/);
    expect(dialog).not.toHaveTextContent(/1 tickets/);
    expect(dialog).toHaveTextContent("otro administrador");
    expect(dialog).not.toHaveTextContent("otro empleado");
    expect(within(dialog).getByRole("textbox", { name: /Email del administrador/ })).toHaveAttribute(
      "placeholder",
      "admin@cohispania.com"
    );
  });

  it("admin con 2 tickets: plural", () => {
    renderModal({ ...admin, openTickets: 2 });
    expect(screen.getByRole("dialog")).toHaveTextContent("2 tickets pendientes");
  });

  it("empleado con 1 ticket: singular", () => {
    renderModal({ ...emp, openTickets: 1 });
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/\b1 ticket\b(?!s)/);
    expect(dialog).not.toHaveTextContent(/1 tickets/);
    expect(dialog).not.toHaveTextContent("se han resuelto");
  });

  it("empleado con 2 tickets: plural", () => {
    renderModal({ ...emp, openTickets: 2 });
    expect(screen.getByRole("dialog")).toHaveTextContent("2 tickets");
  });
});

describe("AuthCodeForm: texto del código", () => {
  it("dice '6 caracteres' y no '6 dígitos'", () => {
    render(
      wrap(
        <AuthCodeForm title="Activa tu cuenta" buttonLabel="Activar" submitFn={vi.fn()} resendFn={vi.fn()} successPath="/login" />,
        "/activation?email=a@x.com"
      )
    );
    expect(screen.getByText(/código de 6 caracteres/)).toBeInTheDocument();
    expect(screen.queryByText(/6 dígitos/)).not.toBeInTheDocument();
  });
});
