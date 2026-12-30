import { Button, CircularProgress } from "@mui/material";
import AppModal from "../common/AppModal";
import LabelForm from "./LabelForm";
import { useLabelForm } from "../../hooks/useLabelForm";
import React, { useEffect } from "react";

const EditLabelModal = ({ open, onClose, label, onEdit, onError }) => {
    const {
        name, setName,
        color, setColor,
        error, setError, fieldErrors, setFieldErrors,
        load, reset,
        isSubmitting,
        handleSubmit
    } = useLabelForm({ mode: "edit", onSuccess: onEdit, onError });
  
    useEffect(() => {
        if (open && label) load(label);
    }, [open, label, load]);

    const handleClose = () => {
        onClose();
        setTimeout(reset, 200);
    };

    return (
        <AppModal
            open={open}
            onClose={handleClose}
            title="Editar Etiqueta"
            maxWidth="xs"
            actions={
                <>
                    <Button onClick={handleClose} color="inherit">Cancelar</Button>
                    <Button
                        onClick={() => handleSubmit(handleClose, label)}
                        variant="contained"
                        color="primary"
                        disabled={isSubmitting}
                        aria-label="Guardar Cambios"
                        aria-busy={isSubmitting}
                    >
                        {isSubmitting ? <CircularProgress size={18} color="inherit" /> : "Guardar Cambios"}
                    </Button>
                </>
            }
        >
            <LabelForm
                name={name}
                setName={(v) => { setName(v); setError(""); setFieldErrors({}); }}
                color={color}
                setColor={(v) => { setColor(v); setError(""); }}
                error={error}
                fieldErrors={fieldErrors}
            />
        </AppModal>
    );
};

export default EditLabelModal;