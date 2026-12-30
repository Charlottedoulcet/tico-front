import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import UsersTable from "../components/users/UsersTable.jsx";
import UserCardMobile from "../components/users/UserCardMobile.jsx";
import UserForm from "../components/users/UserForm.jsx";

const renderUi = (ui) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const employee = { id: 1, name: "Ana Pérez", email: "ana@tico.com", roles: ["ROLE_EMPLOYEE"], isActive: true, deactivated: false };
const admin = { id: 2, name: "Beto Ruiz", email: "beto@tico.com", roles: ["ROLE_ADMIN"], isActive: true, deactivated: false };

describe("etiquetas de rol", () => {
  it("UsersTable: chips y opciones del filtro dicen Administrador y Empleado", async () => {
    renderUi(<UsersTable users={[employee, admin]} onEdit={vi.fn()} />);
    expect(screen.getAllByText("Administrador").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Empleado").length).toBeGreaterThan(0);
    expect(screen.queryByText("Admin")).toBeNull();

    await userEvent.click(screen.getByRole("combobox", { name: /rol/i }));
    expect(screen.getByRole("option", { name: "Administrador" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Empleado" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Admin" })).toBeNull();
  });

  it("UserCardMobile: el chip usa las mismas etiquetas", () => {
    renderUi(
      <>
        <UserCardMobile user={admin} onEdit={vi.fn()} />
        <UserCardMobile user={employee} onEdit={vi.fn()} />
      </>
    );
    const [adminCard, employeeCard] = screen.getAllByRole("article");
    expect(within(adminCard).getByText("Administrador")).toBeInTheDocument();
    expect(within(adminCard).queryByText("Admin")).toBeNull();
    expect(within(employeeCard).getByText("Empleado")).toBeInTheDocument();
  });

  it("UserForm: el select ofrece Empleado y Administrador y envía ADMIN / EMPLOYEE", async () => {
    const onChange = vi.fn();
    renderUi(<UserForm formData={{ name: "", email: "", roles: ["EMPLOYEE"], isActive: true }} onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox", { name: /rol/i }));
    expect(screen.getByRole("option", { name: "Empleado" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Admin" })).toBeNull();
    await userEvent.click(screen.getByRole("option", { name: "Administrador" }));
    expect(onChange).toHaveBeenCalledWith({ target: { name: "roles", value: ["ADMIN"] } });
  });
});
