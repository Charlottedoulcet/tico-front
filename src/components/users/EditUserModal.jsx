import React, { useEffect, useRef, useState } from "react";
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
    const [errors, setErrors] = useState({});
    // Identifies the open modal/user pair; a late response from an earlier one must not set errors.
    const sessionRef = useRef(0);
    useEffect(() => {
        sessionRef.current += 1;
    }, [user, open]);
    const [prevUser, setPrevUser] = useState(user);
    if (user !== prevUser) {
        setPrevUser(user);
        setErrors({});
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

        const session = sessionRef.current;
        try {
            await onEdit(user.id, { name: formData.name, email: formData.email, roles: formData.roles }, statusChanging);
            
            onClose();
        } catch (err) {
            const fieldErrors = err?.response?.data?.errores;
            if (fieldErrors && typeof fieldErrors === "object" && Object.keys(fieldErrors).length > 0) {
                if (session === sessionRef.current) setErrors(fieldErrors);
            } else {
                setErrors({});
                onError(err);
            }
        }
    };

    const handleClose = () => {
        setErrors({});
        onClose();
    };

    return (
        <AppModal
            open={open}
            onClose={handleClose}
            title="Editar Usuario"
            maxWidth="sm"
            actions={
                <>
                    <Button color="inherit" onClick={handleClose}>Cancelar</Button>
                    <Button variant="contained" color="primary" onClick={handleSubmit}>Guardar Cambios</Button>
                </>
            }
        >
            <UserForm
            formData={formData}
            onChange={(e) => {
                const { name, value } = e.target;
                setFormData(prev => ({ ...prev, [name]: value }));
                setErrors(prev => ({ ...prev, [name]: undefined }));
            }}
            errors={errors}
            subtitle="Modifica los datos del usuario"
            showStatus
            showPending={!!user && getUserStatus(user) === "PENDING"}
        />
        </AppModal>
    );
};

export default EditUserModal;
