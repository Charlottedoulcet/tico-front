import React, { useState, useEffect } from "react";
import { Paper, Typography, TextField, MenuItem, Button } from "@mui/material";
import { userService } from "../../services/userService";
import { ticketService } from "../../services/ticketService";
import { useSnackbar } from "notistack";

const AssignAdminPanel = ({ ticket, onRefresh }) => {
    const [admins, setAdmins] = useState([]);
    const [adminsError, setAdminsError] = useState(false);
    const [assignedToId, setAssignedToId] = useState("");
    const [isUpdating, setIsUpdating] = useState(false);
    const { enqueueSnackbar } = useSnackbar();

    useEffect(() => {
        const controller = new AbortController();
        userService.getAllAdmins()
            .then(data => { if (!controller.signal.aborted) setAdmins(data); })
            .catch(() => {
                if (!controller.signal.aborted) setAdminsError(true);
            });
        return () => controller.abort();
    }, []);

    // Sincroniza el admin seleccionado con el ticket/lista de admins actual,
    // ajustado durante el render (no en un efecto) siguiendo el patrón de
    // React para "adaptar el estado cuando cambia una prop".
    const [prevTicket, setPrevTicket] = useState(ticket);
    const [prevAdmins, setPrevAdmins] = useState(admins);
    if (ticket !== prevTicket || admins !== prevAdmins) {
        setPrevTicket(ticket);
        setPrevAdmins(admins);
        if (ticket && admins.length > 0) {
            const matched = admins.find(a => ticket.assignedToId != null && a.id === ticket.assignedToId);
            setAssignedToId(matched?.id ?? "");
        }
    }

    const handleReassign = async () => {
        setIsUpdating(true);
        try {
            await ticketService.assignAdmin(ticket.id, Number(assignedToId), ticket.version);
            await onRefresh?.();
            enqueueSnackbar("Responsable actualizado correctamente.", { variant: "success" });
        } catch (error) {
        enqueueSnackbar(error.response?.status === 409 ? "El ticket ha cambiado. Recárgalo antes de guardar." : error.friendlyMessage || "Error al reasignar administrador.", { variant: "error" });
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        <>
            <Paper elevation={0} sx={{ p: 2, borderRadius: 3, bgcolor: "background.paper", border: "1px solid", borderColor: "border.soft" }}>
                <Typography id="assign-admin-label" variant="caption" sx={{ fontWeight: 700, color: "text.secondary", display: "block", mb: 1.5 }}>
                    ASIGNAR ADMINISTRADOR
                </Typography>
                <TextField
                    select fullWidth size="small"
                    slotProps={{ select: { SelectDisplayProps: { "aria-labelledby": "assign-admin-label", "aria-describedby": adminsError ? "assign-admin-error" : undefined } }, formHelperText: { id: "assign-admin-error" } }}
                    value={assignedToId}
                    disabled={adminsError}
                    error={adminsError}
                    helperText={adminsError ? "No se han podido cargar los administradores." : undefined}
                    onChange={e => setAssignedToId(e.target.value)}
                    sx={{ mb: 1.5 }}
                >
                    {admins.map(admin => (
                        <MenuItem key={admin.id} value={admin.id}>{admin.name}</MenuItem>
                    ))}
                </TextField>
                <Button
                    fullWidth variant="contained" size="small"
                    onClick={handleReassign}
                    disabled={isUpdating || !assignedToId}
                    sx={{ bgcolor: "secondary.main", "&:hover": { bgcolor: "secondary.dark" } }}
                >
                    Guardar
                </Button>
            </Paper>
        </>
    );
};

export default AssignAdminPanel;