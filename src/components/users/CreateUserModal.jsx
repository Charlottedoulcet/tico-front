import React, { useRef, useState } from "react";
import { Button, CircularProgress } from "@mui/material";
import AppModal from "../common/AppModal";
import UserForm from "./UserForm";

const CreateUserModal = ({ open, onClose, onCreate, onError }) => {
    const [formData, setFormData] = useState({ name: "", email: "", roles: ["EMPLOYEE"] });

    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const submittingRef = useRef(false);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
        setErrors((prev) => ({ ...prev, [name]: undefined }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submittingRef.current) return;
        submittingRef.current = true;
        setSubmitting(true);
        try {
            await onCreate(formData);
            setFormData({ name: "", email: "", roles: ["EMPLOYEE"] });
            setErrors({});
            onClose();
        } catch (err) {
            const fieldErrors = err?.response?.data?.errores;
            if (fieldErrors && typeof fieldErrors === "object" && Object.keys(fieldErrors).length > 0) {
                setErrors(fieldErrors);
            } else {
                setErrors({});
                onError(err);
            }
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const handleClose = () => {
        if (submittingRef.current) return;
        setFormData({ name: "", email: "", roles: ["EMPLOYEE"] });
        setErrors({});
        onClose();
    };

    return (
        <AppModal
            open={open}
            onClose={handleClose}
            title="Crear Usuario"
            maxWidth="sm"
            actions={
                <>
                    <Button type="button" variant="outlined" onClick={handleClose} disabled={submitting}>Cancelar</Button>
                    <Button
                        variant="contained"
                        type="submit"
                        form="create-user-form"
                        disabled={submitting}
                        aria-label="Crear Usuario"
                        aria-busy={submitting}
                    >
                        {submitting ? <CircularProgress size={18} color="inherit" /> : "Crear Usuario"}
                    </Button>
                </>
            }
        >
            <form id="create-user-form" onSubmit={handleSubmit} noValidate>
                <button type="submit" hidden />
                <UserForm
                    formData={formData}
                    onChange={handleChange}
                    errors={errors}
                    subtitle="Rellena los datos del nuevo usuario"
                />
            </form>
        </AppModal>
    );
};

export default CreateUserModal;