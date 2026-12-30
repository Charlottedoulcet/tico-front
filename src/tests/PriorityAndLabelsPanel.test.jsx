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
const ticket = { id: 10, priority: "MEDIUM", version: 5, labels: [BUG] };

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
        ticketService.assignLabels.mockResolvedValue([{}]);
        ticketService.removeLabel.mockResolvedValue({});
    });

    it("the dialog cancel button closes the dialog and keeps the edits", async () => {
        const user = userEvent.setup();
        renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
        await expectEditsKept(user);
    });

    it("Escape closes the dialog and keeps the edits", async () => {
        const user = userEvent.setup();
        renderPanel();
        await editAndOpenDialog(user);
        await user.keyboard("{Escape}");
        await expectEditsKept(user);
    });

    it("the dialog close control keeps the edits", async () => {
        const user = userEvent.setup();
        renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.click(within(dialog).getByTestId("CloseIcon"));
        await expectEditsKept(user);
    });

    it("clicking the dialog backdrop keeps the edits", async () => {
        const user = userEvent.setup();
        renderPanel();
        await editAndOpenDialog(user);
        await user.click(document.querySelector(".MuiBackdrop-root"));
        await expectEditsKept(user);
    });

    it("Tab reaches the dialog buttons and Escape keeps the edits and returns focus to the page", async () => {
        const user = userEvent.setup();
        renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.tab();
        await user.tab();
        expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus();
        await user.tab();
        expect(within(dialog).getByRole("button", { name: "Confirmar" })).toHaveFocus();
        await user.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        // Focus returns to the page control that opened the dialog.
        expect(screen.getByRole("button", { name: "Guardar Cambios" })).toHaveFocus();
        await expectEditsKept(user);
    });

    it("confirming saves through the services, refreshes and leaves edit mode", async () => {
        const user = userEvent.setup();
        const { onRefresh } = renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));
        await waitFor(() => expect(onRefresh).toHaveBeenCalled());
        expect(ticketService.changePriority).toHaveBeenCalledWith(10, "CRITICAL", 5);
        expect(ticketService.assignLabels).toHaveBeenCalledWith(10, [1], 5);
        expect(ticketService.removeLabel).toHaveBeenCalledWith(10, 2, 5);
        expect(await screen.findByRole("button", { name: "Cambiar" })).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("the cancel button under the form discards the edits", async () => {
        const user = userEvent.setup();
        renderPanel();
        await user.click(screen.getByRole("button", { name: "Cambiar" }));
        await user.click(screen.getByRole("radio", { name: /Urgente/ }));
        await user.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(screen.getByRole("button", { name: "Cambiar" })).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: /Media/ })).toBeChecked();
        expect(screen.getByText("Bug")).toBeInTheDocument();
    });

    it("on a closed ticket the closed-ticket button and the controls are disabled", async () => {
        const user = userEvent.setup({ pointerEventsCheck: 0 });
        renderPanel({ isClosed: true });
        const button = screen.getByRole("button", { name: "Ticket Cerrado" });
        expect(button).toBeDisabled();
        await user.click(button);
        expect(screen.queryByRole("button", { name: "Guardar Cambios" })).not.toBeInTheDocument();
        screen.getAllByRole("radio").forEach((r) => expect(r).toBeDisabled());
        expect(screen.queryByRole("combobox", { name: /Añadir etiqueta/ })).not.toBeInTheDocument();
    });

    it("on an open assigned ticket the change button is enabled", () => {
        renderPanel();
        expect(screen.getByRole("button", { name: "Cambiar" })).toBeEnabled();
    });

    it("on an open ticket not assigned to me the change button is disabled and explains why", () => {
        renderPanel({ isAssignedToMe: false });
        const button = screen.getByRole("button", { name: "Cambiar" });
        expect(button).toBeDisabled();
        const reason = "Solo quien tiene asignado el ticket puede cambiar la prioridad y las etiquetas.";
        expect(screen.getByText(reason)).toBeVisible();
        expect(button).toHaveAccessibleDescription(reason);
    });

    it("on a closed ticket not assigned to me it still shows the closed-ticket button", () => {
        renderPanel({ isAssignedToMe: false, isClosed: true });
        expect(screen.getByRole("button", { name: "Ticket Cerrado" })).toBeDisabled();
    });

    it("on an open assigned ticket the change button enters edit mode", async () => {
        const user = userEvent.setup();
        renderPanel();
        await user.click(screen.getByRole("button", { name: "Cambiar" }));
        expect(screen.getByRole("button", { name: "Guardar Cambios" })).toBeInTheDocument();
        expect(screen.queryByText(/Solo quien tiene asignado/)).not.toBeInTheDocument();
    });

    it("while saving the main button is disabled", async () => {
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

    it("on a 409 it shows the message, stays in edit mode with the edits and does not refresh", async () => {
        const user = userEvent.setup();
        ticketService.changePriority.mockRejectedValue({ response: { status: 409 } });
        const { onRefresh } = renderPanel();
        const dialog = await editAndOpenDialog(user);
        await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));

        expect(await screen.findByText("El ticket ha cambiado. Recárgalo antes de guardar.")).toBeInTheDocument();
        expect(onRefresh).not.toHaveBeenCalled();
        expect(ticketService.assignLabels).not.toHaveBeenCalled();
        expect(ticketService.removeLabel).not.toHaveBeenCalled();
        await expectEditsKept(user);
    });
});
