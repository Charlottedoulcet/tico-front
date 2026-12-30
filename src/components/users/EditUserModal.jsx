import React, { useState } from "react";
import { Box, TextField, MenuItem, Button, Typography } from "@mui/material";
import AppModal from "../common/AppModal";
import UserForm from "./UserForm";
import { getUserStatus } from "../../utils/userHelpers";

const EditUserModal = ({ open, onClose, onEdit, onError, onNeedsReassign, user }) => {
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        roles: ["EMPLOYEE"],
        status: "ACTIVE",
    });

    // Recarga el formulario cuando cambia el usuario editado, ajustado
    // durante el render en vez de en un efecto.
    const [prevUser, setPrevUser] = useState(user);
    if (user !== prevUser) {
        setPrevUser(user);
        if (user) setFormData({
            name: user.name || "",
            email: user.email || "",
            roles: [
                (Array.isArray(user.roles) ? user.roles[0] : user.roles || "EMPLOYEE")
                    .replace("ROLE_", "")
            ],
            status: getUserStatus(user),
        });
    }

    const handleSubmit = async () => {
        const realStatus = getUserStatus(user);
        const deactivating = realStatus === "ACTIVE" && formData.status === "DEACTIVATED";
        // A pending account chosen as "Activo" is not a change: there is nothing to toggle.
        const statusChanging = formData.status !== realStatus
            && !(realStatus === "PENDING" && formData.status === "ACTIVE");

        if (deactivating && user.openTickets > 0) {
            onNeedsReassign(user, { name: formData.name, email: formData.email, roles: formData.roles });
            return;
        }

        try {
            await onEdit(user.id, { name: formData.name, email: formData.email, roles: formData.roles }, statusChanging);
            
            onClose();
        } catch (err) {
            onError(err);
        }
    };

    return (
        <AppModal
            open={open}
            onClose={onClose}
            title="Editar Usuario"
            maxWidth="sm"
            actions={
                <>
                    <Button color="inherit" onClick={onClose}>Cancelar</Button>
                    <Button variant="contained" color="primary" onClick={handleSubmit}>Guardar Cambios</Button>
                </>
            }
        >
            <UserForm
            formData={formData}
            onChange={(e) => {
                const { name, value } = e.target;
                setFormData(prev => ({ ...prev, [name]: value }));
            }}
            subtitle="Modifica los datos del usuario"
            showStatus
            showPending={!!user && getUserStatus(user) === "PENDING"}
        />
        </AppModal>
    );
};

export default EditUserModal;
