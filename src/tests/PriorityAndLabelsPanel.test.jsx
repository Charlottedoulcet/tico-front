import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import { SnackbarProvider } from "notistack";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import theme from "../styles/theme.js";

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

import PriorityAndLabelsPanel from "../components/detailTicket/PriorityAndLabelsPanel";
import { ticketService } from "../services/ticketService";
import { labelService } from "../services/labelService";

const NUEVA = { id: 1, name: "Nueva", isActive: true };
const BUG = { id: 2, name: "Bug", isActive: true };
const ticket = { id: 10, priority: "MEDIUM", labels: [BUG] };

const renderPanel = (props = {}) => {
    const onRefresh = props.onRefresh ?? vi.fn().mockResolvedValue(true);
    const router = createMemoryRouter(
        [{
            path: "/",
            element: (
                <PriorityAndLabelsPanel
                    ticket={ticket}
                    isAssignedToMe
                    isClosed={false}
                    {...props}
                    onRefresh={onRefresh}
                />
            ),
        }],
        { initialEntries: ["/"] }
    );
    render(
        <ThemeProvider theme={theme}>
            <SnackbarProvider>
                <RouterProvider router={router} />
            </SnackbarProvider>
        </ThemeProvider>
    );
    return { onRefresh };
};

// Starts editing, sets priority to "Urgente", adds "Nueva", removes "Bug", opens the dialog.
const editAndOpenDialog = async (user) => {
    await user.click(screen.getByRole("button", { name: "Cambiar" }));
    await user.click(screen.getByRole("radio", { name: /Urgente/ }));
    await user.click(screen.getByRole("combobox", { name: /Añadir etiqueta/ }));
    await user.click(await screen.findByRole("option", { name: "Nueva" }));
    await user.click(screen.getAllByTestId("CancelIcon")[0]);
    await user.click(screen.getByRole("button", { name: "Guardar Cambios" }));
    return screen.findByRole("dialog", { name: "¿Guardar cambios?" });
};

const expectEditsKept = async (user) => {
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Urgente/ })).toBeChecked();
    expect(screen.getByText("Nueva")).toBeInTheDocument();
    expect(screen.queryByText("Bug")).not.toBeInTheDocument();
    // The save button still opens the dialog with the edits intact.
    await user.click(screen.getByRole("button", { name: "Guardar Cambios" }));
    expect(await screen.findByRole("dialog", { name: "¿Guardar cambios?" })).toBeInTheDocument();
    // The page behind the open dialog is aria-hidden, so query with hidden: true.
    expect(screen.getByRole("radio", { name: /Urgente/, hidden: true })).toBeChecked();
    expect(screen.getByText("Nueva")).toBeInTheDocument();
};

describe("PriorityAndLabelsPanel", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        labelService.getActiveLabels.mockResolvedValue([NUEVA, BUG]);
        ticketService.changePriority.mockResolvedValue({});
        ticketService.assignLabels.mockResolvedValue({});
        ticketService.removeLabel.mockResolvedValue({});
    });

    it("el botón Cancelar del diálogo cierra el diálogo y conserva las ediciones", async () => {
        const user = userEvent.setup();
        renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
        await expectEditsKept(user);
    });

    it("Escape cierra el diálogo y conserva las ediciones", async () => {
        const user = userEvent.setup();
        renderPanel();
        await editAndOpenDialog(user);
        await user.keyboard("{Escape}");
        await expectEditsKept(user);
    });

    it("el control de cierre del diálogo conserva las ediciones", async () => {
        const user = userEvent.setup();
        renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.click(within(dialog).getByTestId("CloseIcon"));
        await expectEditsKept(user);
    });

    it("pulsar el fondo del diálogo conserva las ediciones", async () => {
        const user = userEvent.setup();
        renderPanel();
        await editAndOpenDialog(user);
        await user.click(document.querySelector(".MuiBackdrop-root"));
        await expectEditsKept(user);
    });

    it("con teclado se llega a los botones del diálogo y Escape conserva las ediciones", async () => {
        const user = userEvent.setup();
        renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.tab();
        await user.tab();
        expect(dialog.contains(document.activeElement)).toBe(true);
        await user.keyboard("{Escape}");
        await expectEditsKept(user);
    });

    it("Confirmar guarda con los servicios, refresca y sale del modo edición", async () => {
        const user = userEvent.setup();
        const { onRefresh } = renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));
        await waitFor(() => expect(onRefresh).toHaveBeenCalled());
        expect(ticketService.changePriority).toHaveBeenCalledWith(10, "CRITICAL");
        expect(ticketService.assignLabels).toHaveBeenCalledWith(10, [1]);
        expect(ticketService.removeLabel).toHaveBeenCalledWith(10, 2);
        expect(await screen.findByRole("button", { name: "Cambiar" })).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("el botón Cancelar bajo el formulario descarta las ediciones", async () => {
        const user = userEvent.setup();
        renderPanel();
        await user.click(screen.getByRole("button", { name: "Cambiar" }));
        await user.click(screen.getByRole("radio", { name: /Urgente/ }));
        await user.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(screen.getByRole("button", { name: "Cambiar" })).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: /Media/ })).toBeChecked();
        expect(screen.getByText("Bug")).toBeInTheDocument();
    });

    it("en un ticket cerrado el botón 'Ticket Cerrado' y los controles están deshabilitados", async () => {
        const user = userEvent.setup({ pointerEventsCheck: 0 });
        renderPanel({ isClosed: true });
        const button = screen.getByRole("button", { name: "Ticket Cerrado" });
        expect(button).toBeDisabled();
        await user.click(button);
        expect(screen.queryByRole("button", { name: "Guardar Cambios" })).not.toBeInTheDocument();
        screen.getAllByRole("radio").forEach((r) => expect(r).toBeDisabled());
        expect(screen.queryByRole("combobox", { name: /Añadir etiqueta/ })).not.toBeInTheDocument();
    });

    it("con el ticket abierto y asignado el botón es 'Cambiar' y está habilitado", () => {
        renderPanel();
        expect(screen.getByRole("button", { name: "Cambiar" })).toBeEnabled();
    });

    it("mientras se guarda el botón principal está deshabilitado", async () => {
        const user = userEvent.setup();
        let release;
        const onRefresh = vi.fn(() => new Promise((res) => { release = res; }));
        renderPanel({ onRefresh });
        const dialog = await editAndOpenDialog(user);
        await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));
        await waitFor(() => expect(onRefresh).toHaveBeenCalled());
        expect(screen.getByRole("button", { name: "Guardar Cambios", hidden: true })).toBeDisabled();
        release(true);
        expect(await screen.findByRole("button", { name: "Cambiar" })).toBeEnabled();
    });
});
