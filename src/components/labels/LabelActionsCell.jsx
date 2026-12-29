import { useId } from "react";
import { Box, Link, Tooltip, Typography } from "@mui/material";
import { Lock as LockIcon } from "@mui/icons-material";
const actionLinkSx = (color) => ({
    textDecoration: "none",
    fontWeight: 700,
    color,
    fontSize: "12px",
    border: "none",
    bgcolor: "transparent",
    cursor: "pointer",
});
const BLOCKED_REASON = "Tiene tickets activos. Resuélvelos antes de desactivar.";
const LabelActionsCell = ({ label, isInactiveVariant, onEdit, onToggle, showReason = false }) => {
    const reasonId = useId();
    const canToggleOff = label.activeTickets === 0;
    return (
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", flexWrap: showReason ? "wrap" : "nowrap" }}>
            {!isInactiveVariant && onEdit && (
                <Box sx={{ width: 70, display: "flex", justifyContent: "center" }}>
                    <Link
                        component="button"
                        onClick={() => onEdit(label)}
                        sx={actionLinkSx("primary.main")}
                    >
                        EDITAR
                    </Link>
                </Box>
            )}
            <Box sx={{ width: 110, display: "flex", justifyContent: "center" }}>
                {isInactiveVariant ? (
                    <Link
                        component="button"
                        onClick={() => onToggle(label)}
                        sx={actionLinkSx("success.main")}
                    >
                        ACTIVAR
                    </Link>
                ) : (
                    <Tooltip
                        title={!canToggleOff
                            ? BLOCKED_REASON
                            : "Desactivar etiqueta"
                        }
                        disableHoverListener={canToggleOff}
                    >
                        <span style={{ display: "flex", justifyContent: "center", width: "100%" }}>
                            <Link
                                component="button"
                                disabled={!canToggleOff}
                                aria-describedby={showReason && !canToggleOff ? reasonId : undefined}
                                onClick={() => canToggleOff && onToggle(label)}
                                sx={{
                                    ...actionLinkSx(canToggleOff ? "error.main" : "text.disabled"),
                                    cursor: canToggleOff ? "pointer" : "not-allowed",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 0.5
                                }}
                            >
                                {!canToggleOff && <LockIcon sx={{ fontSize: 14 }} />}
                                DESACTIVAR
                            </Link>
                        </span>
                    </Tooltip>
                )}
            </Box>
            {showReason && !isInactiveVariant && !canToggleOff && (
                <Typography id={reasonId} variant="caption" sx={{ width: "100%", textAlign: "center", color: "text.mid", mt: 0.5 }}>
                    {BLOCKED_REASON}
                </Typography>
            )}
        </Box>
    );
};
export default LabelActionsCell;