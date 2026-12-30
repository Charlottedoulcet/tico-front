import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import UsersTable from "../components/users/UsersTable.jsx";
import LabelTable from "../components/labels/LabelTable.jsx";

vi.mock("../services/labelService", () => ({
  labelService: { updateLabel: vi.fn(), getAllLabels: vi.fn() },
}));

const renderUi = (ui) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const makeUser = (id, name, extra = {}) => ({
  id,
  name,
  email: `${name.toLowerCase().replace(/\s/g, ".")}@tico.com`,
  roles: ["ROLE_EMPLOYEE"],
  openTickets: id,
  isActive: true,
  deactivated: false,
  ...extra,
});

const users = [
  makeUser(1, "Ana Pérez"),
  makeUser(2, "Beto Ruiz", { roles: ["ROLE_ADMIN"], isActive: true, deactivated: true, openTickets: 7 }),
  makeUser(3, "Carla Gómez"),
];

const makeLabel = (id, name, extra = {}) => ({
  id,
  name,
  color: "#ff0000",
  activeTickets: 0,
  closedTickets: id + 10,
  ...extra,
});

const cardOf = (text) => screen.getAllByRole("article").find((a) => within(a).queryByText(text));
const page2 = () => screen.getByRole("button", { name: /page 2|página 2/i });

describe("UsersTable mobile cards", () => {
  it("shows every user's data inside cards (AC1)", () => {
    renderUi(<UsersTable users={users} onEdit={vi.fn()} />);
    expect(screen.getAllByRole("article")).toHaveLength(3);
    const beto = cardOf("Beto Ruiz");
    expect(within(beto).getByText("beto.ruiz@tico.com")).toBeInTheDocument();
    expect(within(beto).getByText("Administrador")).toBeInTheDocument();
    expect(within(beto).getByText("7")).toBeInTheDocument();
    expect(within(beto).getByText("Inactivo")).toBeInTheDocument();
    expect(within(cardOf("Ana Pérez")).getByText("Activo")).toBeInTheDocument();
  });

  it("calls onEdit with the user from the card (AC2)", async () => {
    const onEdit = vi.fn();
    renderUi(<UsersTable users={users} onEdit={onEdit} />);
    await userEvent.click(within(cardOf("Beto Ruiz")).getByRole("button", { name: "EDITAR" }));
    expect(onEdit).toHaveBeenCalledWith(users[1]);
  });

  it("paginates cards so every user is reachable (AC7)", async () => {
    const many = Array.from({ length: 7 }, (_, i) => makeUser(i + 1, `Persona ${i + 1}`));
    renderUi(<UsersTable users={many} onEdit={vi.fn()} />);
    expect(screen.getAllByRole("article")).toHaveLength(5);
    await userEvent.click(page2());
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(cardOf("Persona 7")).toBeTruthy();
  });

  it("renders no cards and keeps the toolbar with no users (AC8)", () => {
    renderUi(<UsersTable users={[]} onEdit={vi.fn()} />);
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByPlaceholderText(/buscar por nombre o email/i)).toBeEnabled();
  });

  it("filters cards by email and by role with a named select (AC9)", async () => {
    renderUi(<UsersTable users={users} onEdit={vi.fn()} />);
    const search = screen.getByPlaceholderText(/buscar por nombre o email/i);
    await userEvent.type(search, "carla.g");
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(cardOf("Carla Gómez")).toBeTruthy();
    await userEvent.clear(search);

    await userEvent.click(screen.getByRole("combobox", { name: /rol/i }));
    await userEvent.click(screen.getByRole("option", { name: "Administrador" }));
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(cardOf("Beto Ruiz")).toBeTruthy();
  });
});

describe("LabelTable mobile cards", () => {
  const labels = [
    makeLabel(1, "Bug", { activeTickets: 0 }),
    makeLabel(2, "Urgente", { activeTickets: 4 }),
  ];

  it("shows name and counts, and DESACTIVAR calls onToggle when allowed (AC3)", async () => {
    const onToggle = vi.fn();
    renderUi(<LabelTable title="Activas" labels={labels} onToggle={onToggle} onEdit={vi.fn()} />);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    const urgente = cardOf("Urgente");
    expect(within(urgente).getByText("4")).toBeInTheDocument();
    expect(within(urgente).getByText("12")).toBeInTheDocument();
    await userEvent.click(within(cardOf("Bug")).getByRole("button", { name: "DESACTIVAR" }));
    expect(onToggle).toHaveBeenCalledWith(labels[0]);
  });

  it("disabled DESACTIVAR explains why without hover and does not toggle (AC4)", async () => {
    const onToggle = vi.fn();
    renderUi(<LabelTable title="Activas" labels={labels} onToggle={onToggle} onEdit={vi.fn()} />);
    const card = cardOf("Urgente");
    const btn = within(card).getByRole("button", { name: /DESACTIVAR/ });
    expect(btn).toBeDisabled();
    const reason = /resuélvelos antes de desactivar/i;
    const describedBy = btn.getAttribute("aria-describedby");
    const target = describedBy && document.getElementById(describedBy.split(" ")[0]);
    expect((target && reason.test(target.textContent)) || reason.test(card.textContent)).toBe(true);
    await userEvent.click(btn);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it("inactive variant shows ACTIVAR, no EDITAR and no active count (AC5)", async () => {
    const onToggle = vi.fn();
    const inactive = [makeLabel(5, "Vieja", { closedTickets: 33 })];
    renderUi(
      <LabelTable title="Inactivas" labels={inactive} isInactiveVariant onToggle={onToggle} onEdit={vi.fn()} />
    );
    const card = cardOf("Vieja");
    expect(within(card).queryByRole("button", { name: "EDITAR" })).toBeNull();
    expect(within(card).queryByText(/activos/i)).toBeNull();
    expect(within(card).getByText("33")).toBeInTheDocument();
    await userEvent.click(within(card).getByRole("button", { name: "ACTIVAR" }));
    expect(onToggle).toHaveBeenCalledWith(inactive[0]);
  });

  it("EDITAR on a card opens the edit modal with that label (AC6)", async () => {
    renderUi(<LabelTable title="Activas" labels={labels} onToggle={vi.fn()} onEdit={vi.fn()} />);
    await userEvent.click(within(cardOf("Urgente")).getByRole("button", { name: "EDITAR" }));
    expect(await screen.findByText("Editar Etiqueta")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Urgente")).toBeInTheDocument();
  });

  it("paginates cards (AC7)", async () => {
    const many = Array.from({ length: 6 }, (_, i) => makeLabel(i + 1, `Etiqueta ${i + 1}`));
    renderUi(<LabelTable title="Activas" labels={many} onToggle={vi.fn()} onEdit={vi.fn()} />);
    expect(screen.getAllByRole("article")).toHaveLength(5);
    await userEvent.click(page2());
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(cardOf("Etiqueta 6")).toBeTruthy();
  });

  it("filters cards by name and survives an empty result (AC8, AC9)", async () => {
    renderUi(<LabelTable title="Activas" showFilter labels={labels} onToggle={vi.fn()} onEdit={vi.fn()} />);
    const search = screen.getByPlaceholderText(/buscar etiqueta/i);
    await userEvent.type(search, "bug");
    expect(screen.getAllByRole("article")).toHaveLength(1);
    await userEvent.clear(search);
    await userEvent.type(search, "zzz");
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(search).toBeEnabled();
  });
});
