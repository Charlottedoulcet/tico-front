import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import * as ticketMessages from "../services/ticketMessageService";
import * as users from "../services/userService";
import * as tickets from "../services/ticketService";
import * as labels from "../services/labelService";
import * as enums from "../utils/enums";

const readme = readFileSync("README.md", "utf8");

describe("código muerto eliminado", () => {
    it("ticketMessageService no expone deleteMessage", () => {
        expect(ticketMessages.deleteMessage).toBeUndefined();
        expect(ticketMessages.ticketMessageService.deleteMessage).toBeUndefined();
        expect(ticketMessages.createMessage).toBeTypeOf("function");
    });

    it("userService no expone getUserActiveTickets ni getUserById", () => {
        for (const name of ["getUserActiveTickets", "getUserById"]) {
            expect(users[name]).toBeUndefined();
            expect(users.userService[name]).toBeUndefined();
        }
        expect(users.getAllUsers).toBeTypeOf("function");
    });

    it("ticketService no expone assignLabel ni changeStatus", () => {
        for (const name of ["assignLabel", "changeStatus"]) {
            expect(tickets[name]).toBeUndefined();
            expect(tickets.ticketService[name]).toBeUndefined();
        }
        expect(tickets.assignLabels).toBeTypeOf("function");
    });

    it("labelService no expone searchLabels", () => {
        expect(labels.searchLabels).toBeUndefined();
        expect(labels.labelService.searchLabels).toBeUndefined();
        expect(labels.getAllLabels).toBeTypeOf("function");
    });

    it("enums no exporta PRIORITY_LABELS ni STATUS_LABELS", () => {
        expect(enums.PRIORITY_LABELS).toBeUndefined();
        expect(enums.STATUS_LABELS).toBeUndefined();
        expect(enums.TICKET_PRIORITY).toBeDefined();
        expect(enums.TICKET_STATUS).toBeDefined();
    });

    it("DeleteUserModal y DashboardAdmin ya no existen", () => {
        const files = Object.keys(
            import.meta.glob(["../components/modals/*.jsx", "../pages/*.jsx"])
        );
        expect(files.some((f) => f.endsWith("/AlertModal.jsx"))).toBe(true);
        expect(files.some((f) => f.endsWith("/DeleteUserModal.jsx"))).toBe(false);
        expect(files.some((f) => f.endsWith("/DashboardAdmin.jsx"))).toBe(false);
    });

    it("el README no menciona los archivos eliminados", () => {
        expect(readme).not.toContain("DeleteUserModal.jsx");
        expect(readme).not.toContain("DashboardAdmin.jsx");
    });
});
