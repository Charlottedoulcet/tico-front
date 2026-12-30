import { useEffect, useRef } from "react";
import { Box, Button, CircularProgress, Typography, Fade } from "@mui/material";
import { CheckCircle as CheckCircleIcon } from "@mui/icons-material";
import AppModal from "../common/AppModal";
import LabelForm from "./LabelForm";
import { useLabelForm } from "../../hooks/useLabelForm";

const CreateLabelModal = ({ open, onClose, onCreate, onError }) => {
    const {
        name, setName,
        color, setColor,
        error, setError, fieldErrors, setFieldErrors,
        isSuccess,
        isSubmitting,
        cancelClose,
        reset,
        handleSubmit
    } = useLabelForm({ mode: "create", onSuccess: onCreate, onError });

    // The save button disappears on success, so move focus to the success message to keep keyboard users in the dialog.
    const successRef = useRef(null);
    useEffect(() => {
        if (isSuccess) successRef.current?.focus();
    }, [isSuccess]);

    const handleClose = () => {
        cancelClose();
        onClose();
        setTimeout(reset, 200);
    };

    return (
        <AppModal
            open={open}
            onClose={handleClose}
            title="Nueva Etiqueta"
            maxWidth="xs"
            actions={!isSuccess && (
                <>
                    <Button type="button" onClick={handleClose} color="inherit">Cancelar</Button>
                    <Button
                        type="submit"
                        form="create-label-form"
                        variant="contained"
                        color="primary"
                        disabled={isSubmitting}
                        aria-label="Guardar Etiqueta"
                        aria-busy={isSubmitting}
                    >
                        {isSubmitting ? <CircularProgress size={18} color="inherit" /> : "Guardar Etiqueta"}
                    </Button>
                </>
            )}
        >
            {isSuccess ? (
                <Fade in>
                    <Box ref={successRef} tabIndex={-1} sx={{ textAlign: "center", py: 3, outline: "none" }}>
                        <CheckCircleIcon sx={{ color: "success.main", fontSize: 50, mb: 1 }} />
                        <Typography variant="h3" color="success.main">
                            ¡Etiqueta creada con éxito!
                        </Typography>
                    </Box>
                </Fade>
            ) : (
                <form
                    id="create-label-form"
                    onSubmit={(e) => { e.preventDefault(); handleSubmit(handleClose); }}
                    noValidate
                >
                    <LabelForm
                        name={name}
                        setName={(v) => { setName(v); setError(""); setFieldErrors({}); }}
                        color={color}
                        setColor={(v) => { setColor(v); setError(""); }}
                        error={error}
                        fieldErrors={fieldErrors}
                    />
                </form>
            )}
        </AppModal>
    );
};

export default CreateLabelModal;