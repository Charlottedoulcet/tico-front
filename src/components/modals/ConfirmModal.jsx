import { Typography, Button, CircularProgress } from "@mui/material";
import AppModal from "../common/AppModal";

const ConfirmModal = ({
    open,
    onClose,
    onConfirm,
    title,
    message,
    confirmLabel = "Confirmar",
    cancelLabel = "Cancelar",
    confirmColor = "primary",
    children,
    loading = false,
}) => (
    <AppModal
        open={open}
        onClose={onClose}
        title={title}
        maxWidth="xs"
        actions={
            <>
                <Button onClick={onClose}>{cancelLabel}</Button>
                <Button
                    onClick={onConfirm}
                    variant="contained"
                    color={confirmColor}
                    disabled={loading}
                    aria-label={confirmLabel}
                    aria-busy={loading}
                >
                    {loading ? <CircularProgress size={18} color="inherit" /> : confirmLabel}
                </Button>
            </>
        }
    >
        {message && (
            <Typography variant="body2" color="text.secondary">
                {message}
            </Typography>
        )}
        {children}
    </AppModal>
);

export default ConfirmModal;