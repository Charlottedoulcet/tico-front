import React, { useState } from "react";
import { Paper, Box } from "@mui/material";
import Chip from "@mui/material/Chip";
import Link from "@mui/material/Link";
import IconButton from "@mui/material/IconButton";
import UserAvatar from "../common/UserAvatar";
import UserCardMobile from "./UserCardMobile";
import DataTable from "../common/DataTable";
import TableToolbar from "../common/TableToolbar";
import { getRole, getUserStatus, USER_STATUS_CHIP } from "../../utils/userHelpers";
import { ROLE_CONFIG } from "../../utils/enums";

const roleOptions = [
    { value: "", label: "Todos" },
    { value: "EMPLOYEE", label: ROLE_CONFIG.EMPLOYEE.label },
    { value: "ADMIN", label: ROLE_CONFIG.ADMIN.label },
];

const actionLinkSx = (color) => ({
    textDecoration: "none",
    fontWeight: 700,
    color,
    fontSize: "12px",
    border: "none",
    bgcolor: "transparent",
    cursor: "pointer",
});

const UsersTable = ({ users, onEdit, title = "Usuarios" }) => {
    const [searchQuery, setSearchQuery] = useState("");
    const [roleFilter, setRoleFilter]   = useState("");

    const filteredUsers = users.filter((user) => {
        const matchesSearch =
            user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            user.email.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesRole = roleFilter === "" || getRole(user) === roleFilter;
        return matchesSearch && matchesRole;
    });

    return (
        <Paper sx={{ borderRadius: 2, boxShadow: 1, mb: 4, overflow: "hidden", bgcolor: "background.paper" }}>
            <TableToolbar
                title={title}
                showFilter={true}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Buscar por nombre o email..."
                sortOption={roleFilter}
                onSortChange={setRoleFilter}
                sortOptions={roleOptions}
                sortLabel="Rol"
            />
            <DataTable data={filteredUsers} itemsPerPage={5}
                mobileRenderer={(user) => <UserCardMobile key={user.id} user={user} onEdit={onEdit} />}
                columns={[
                    {
                        header: "Nombre",
                        renderCell: (user) => (
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                                <UserAvatar name={user.name} role={getRole(user)} />
                                {user.name}
                            </Box>
                        ),
                    },
                    {
                        header: "Email",
                        renderCell: (user) => user.email,
                    },
                    {
                        header: "Rol",
                        renderCell: (user) => (
                            <Chip
                                label={ROLE_CONFIG[getRole(user)].label}
                                size="small"
                                sx={{
                                    bgcolor: getRole(user) === "ADMIN" ? "status.open.bg" : "background.default",
                                    color: getRole(user) === "ADMIN" ? "blueAccent.main" : "text.mid",
                                }}
                            />
                        ),
                    },
                    {
                        header: "Tickets pendientes",
                        renderCell: (user) => `${user.openTickets ?? 0}`,
                    },
                    {
                        header: "Estado",
                        renderCell: (user) => (
                            <Chip
                                label={USER_STATUS_CHIP[getUserStatus(user)].label}
                                size="small"
                                sx={{
                                    bgcolor: USER_STATUS_CHIP[getUserStatus(user)].bgcolor,
                                    color: USER_STATUS_CHIP[getUserStatus(user)].color,
                                }}
                            />
                        ),
                    },
                    {
                        header: "Acciones",
                        renderCell: (user) => (
                            <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                                <Link component="button" onClick={() => onEdit(user)} sx={actionLinkSx("primary.main")}>
                                    EDITAR
                                </Link>
                            </Box>
                        ),
                    },
                ]} 
            />
        </Paper>
    );
}
export default UsersTable;
