import React, { useRef, useState } from "react";
import { Typography, TextField, Button, Alert, Checkbox, FormControlLabel, Box, CircularProgress } from "@mui/material";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import AppModal from "../common/AppModal";
import { getRole } from "../../utils/userHelpers";
import { pluralize } from "../../utils/pluralize";

const DeactivateUserModal = ({ open, onClose, user, onDeactivate }) => {
    const [reassignEmail, setReassignEmail] = useState("");
    const [wantsToReassign, setWantsToReassign] = useState(false);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const submittingRef = useRef(false);

    // Limpia el formulario al cerrar el modal o al cambiar de usuario, ajustado durante el render.
    const [prevOpen, setPrevOpen] = useState(open);
    const [prevUser, setPrevUser] = useState(user);
    if (open !== prevOpen || user !== prevUser) {
        setPrevOpen(open);
        setPrevUser(user);
        if (!open || user !== prevUser) {
            setReassignEmail("");
            setWantsToReassign(false);
            setError("");
        }
    }

    if (!user) return null;

    const hasActiveTickets = user.openTickets > 0;

    const confirmText = hasActiveTickets && (getRole(user) === "ADMIN" || wantsToReassign) ? "Reasignar y desactivar" : "Desactivar usuario";

    const handleConfirm = async () => {
        if (submittingRef.current) return;
        const isAdmin = getRole(user) === "ADMIN";
        const requiresEmail = hasActiveTickets && (isAdmin || wantsToReassign);

        if (requiresEmail && !reassignEmail.trim()) {
            setError("Introduce el email del empleado que recibirá los tickets.");
            return;
        }
        submittingRef.current = true;
        setSubmitting(true);
        try {
            const finalEmail = requiresEmail ? reassignEmail.trim() : null;
            await onDeactivate(user.id, finalEmail);
            onClose();
        } catch {
            // The error is already reported by the caller; keep the modal open.
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    return (
        <AppModal
            open={open}
            onClose={onClose}
            title= "Desactivar usuario"
            maxWidth="xs"
            actions={
                <>
                    <Button color="inherit" onClick={onClose}>Cancelar</Button>
                    <Button variant="contained" color="error" onClick={handleConfirm} disabled={submitting} aria-label={confirmText} aria-busy={submitting}>
                        {submitting ? <CircularProgress size={18} color="inherit" /> : confirmText}
                    </Button>
                </>
            }
        >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {user.name} · {user.email}
            </Typography>

            {hasActiveTickets ? (
                getRole(user) === "ADMIN" ? (
                <>
                    <Alert severity="warning" icon={<WarningAmberIcon fontSize="small" />} sx={{ mb: 2 }}>
                        Este administrador tiene <strong>{user.openTickets} {pluralize(user.openTickets, "ticket pendiente", "tickets pendientes")} sin cerrar</strong>. Debes
                        reasignarlos a otro administrador para poder desactivarlo.
                    </Alert>
                    <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                        Email del administrador que recibirá los tickets
                    </Typography>
                    <TextField
                        fullWidth size="small"
                        placeholder="admin@cohispania.com"
                        slotProps={{ htmlInput: { "aria-label": "Email del administrador que recibirá los tickets", "aria-describedby": error ? "deactivate-error" : undefined } }}
                        value={reassignEmail}
                        onChange={(e) => { setReassignEmail(e.target.value); setError(""); }}
                        type="email"
                        error={!!error}
                    />
                </>
            ) : (
                <>
                        <Alert severity="info" sx={{ mb: 2 }}>
                            Este empleado reportó <strong>{user.openTickets} {pluralize(user.openTickets, "ticket", "tickets")}</strong> que aún {pluralize(user.openTickets, "no se ha resuelto", "no se han resuelto")}.
                        </Alert>
                        
                        <FormControlLabel
                            control={
                                <Checkbox 
                                    checked={wantsToReassign} 
                                    onChange={(e) => { setWantsToReassign(e.target.checked); setError(""); }} 
                                />
                            }
                            label="Reasignar la propiedad de estos tickets a otra persona"
                        />
                        {wantsToReassign && (
                            <Box sx={{ mt: 2 }}>
                                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                                    Email del nuevo propietario
                                </Typography>
                                <TextField
                                    fullWidth size="small"
                                    placeholder="jefe@cohispania.com"
                                    slotProps={{ htmlInput: { "aria-label": "Email del nuevo propietario", "aria-describedby": error ? "deactivate-error" : undefined } }}
                                    value={reassignEmail}
                                    onChange={(e) => { setReassignEmail(e.target.value); setError(""); }}
                                    type="email"
                                    error={!!error}
                                />
                            </Box>
                        )}
                    </>
                )
            ) : (
                <Typography variant="body1" color="text.secondary">
                        Este usuario no tiene tickets activos. Puedes desactivarlo directamente.
                </Typography>
            )}

            {error && <Alert id="deactivate-error" severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        </AppModal>
    );
};

export default DeactivateUserModal;
