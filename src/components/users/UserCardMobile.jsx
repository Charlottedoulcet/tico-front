import { Box, Typography, Chip, Link } from "@mui/material";
import UserAvatar from "../common/UserAvatar";
import { getRole, getUserStatus, USER_STATUS_CHIP } from "../../utils/userHelpers";
import { ROLE_CONFIG } from "../../utils/enums";

export default function UserCardMobile({ user, onEdit }) {
    const role = getRole(user);
    const status = getUserStatus(user);
    return (
        <Box component="article" sx={{ mb: 3, p: 2, borderRadius: 2, border: "1px solid", borderColor: "border.soft" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                <UserAvatar name={user.name} role={role} />
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{user.name}</Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>{user.email}</Typography>
                </Box>
            </Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mb: 1 }}>
                <Chip
                    label={ROLE_CONFIG[role].label}
                    size="small"
                    sx={{
                        bgcolor: role === "ADMIN" ? "status.open.bg" : "background.default",
                        color: role === "ADMIN" ? "blueAccent.main" : "text.mid",
                    }}
                />
                <Chip
                    label={USER_STATUS_CHIP[status].label}
                    size="small"
                    sx={{
                        bgcolor: USER_STATUS_CHIP[status].bgcolor,
                        color: USER_STATUS_CHIP[status].color,
                    }}
                />
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Tickets pendientes: <Box component="span" sx={{ fontWeight: 600, color: "text.primary" }}>{user.openTickets ?? 0}</Box>
                </Typography>
                <Link component="button" onClick={() => onEdit(user)} sx={{ fontWeight: 700, fontSize: "12px", textDecoration: "none" }}>
                    EDITAR
                </Link>
            </Box>
        </Box>
    );
}
