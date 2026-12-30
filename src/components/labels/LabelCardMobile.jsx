import { Box, Typography } from "@mui/material";
import LabelActionsCell from "./LabelActionsCell";

export default function LabelCardMobile({ label, isInactiveVariant, onEdit, onToggle }) {
    return (
        <Box component="article" sx={{ mb: 3, p: 2, borderRadius: 2, border: "1px solid", borderColor: "border.soft" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                <Box sx={{ width: 12, height: 12, borderRadius: "50%", bgcolor: label.color, flexShrink: 0 }} />
                <Typography sx={{ fontWeight: 600, color: "text.primary", overflowWrap: "anywhere" }}>{label.name}</Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 3, mb: 1 }}>
                {!isInactiveVariant && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        Tickets activos: <Box component="span" sx={{ fontWeight: 600, color: "text.primary" }}>{label.activeTickets}</Box>
                    </Typography>
                )}
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Tickets cerrados: <Box component="span" sx={{ fontWeight: 600, color: "text.primary" }}>{label.closedTickets}</Box>
                </Typography>
            </Box>
            <LabelActionsCell
                label={label}
                isInactiveVariant={isInactiveVariant}
                onEdit={onEdit}
                onToggle={onToggle}
                showReason
            />
        </Box>
    );
}
