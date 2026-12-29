import { Paper, Box, Typography, Link } from "@mui/material";
import { ArrowForward as ArrowIcon} from "@mui/icons-material";
import React from "react";
import DataTable from "../common/DataTable";
import LoadError from "../common/LoadError";
import TableToolbar from "../common/TableToolbar";
import { useLocation, Link as RouterLink } from "react-router-dom";
import EnumChip from "../common/EnumChip";
import TicketLabels from "./TicketLabels";
import LatestDateInfo from "./LatestDateInfo";
import TicketCardMobile from "./TicketCardMobile";
import { STATUS_CONFIG, PRIORITY_CONFIG } from "../../utils/enums";

 const TicketTable = ({ title, tickets, totalElements, page, onPageChange, pending = false, loadFailed = false, onRetry, searchQuery = "", onSearchChange, sortOption = "recent", onSortChange, showFilter = false, variant = "default" }) => {
    const location = useLocation();

return (
        <Paper component="section" aria-label={`Tabla de ${title}`} sx={{ borderRadius: 2, boxShadow: 1, mb: 4, overflow: "hidden", width: '100%', bgcolor: 'background.paper' }}>
            <TableToolbar 
                title={title}
                showFilter={showFilter}
                searchQuery={searchQuery}
                onSearchChange={onSearchChange}
                searchPlaceholder="Buscar ID o título..."
                sortOption={sortOption}
                onSortChange={onSortChange}
                sortOptions={[
                    { value: "recent", label: "Más recientes" },
                    { value: "oldest", label: "Más antiguos" },
                    { value: "priority", label: "Mayor prioridad" },
                    { value: "status", label: "Estado" },
                    ...(variant === "all" ? [{ value: "unassigned", label: "Sin asignar" }] : [])
                ]}
            />
            {loadFailed ? (
                <LoadError onRetry={onRetry} minHeight="160px" />
            ) : (
            <DataTable 
                columns={[
                        { header: "ID", renderCell: (t) => <Typography sx={{ fontWeight: 700, color: 'primary.main', fontSize: "13px" }}>TIC-{t.id}</Typography> },
                        { header: "TÍTULO", renderCell: (t) => <Typography sx={{ fontWeight: 500, maxWidth: 250, color: 'text.primary', fontSize: "13px" }}>{t.title}</Typography> },
                        ["assigned", "all"].includes(variant) && {
                            header: "EMPLEADO", 
                            renderCell: (t) => <Typography sx={{ fontWeight: 500, color: 'text.primary', fontSize: "13px" }}>{t.createdByName || "Desconocido"}</Typography>
                        },
                        { header: "ETIQUETAS", renderCell: (t) => <TicketLabels labels={t.labels} /> },
                        { header: "PRIORIDAD", renderCell: (t) => <EnumChip value={t.priority} config={PRIORITY_CONFIG} type="priority" />},
                        { header: "ESTADO", renderCell: (t) => <EnumChip value={t.status} config={STATUS_CONFIG} type="status" /> },
                        variant === "all" && {
                            header: " ASIGNADO A",
                            renderCell: (t) => <Typography sx={{ fontWeight: 500, color: 'text.primary', fontSize: "13px" }}>{t.assignedToName || "Sin asignar"}</Typography>
                        },
                        { header: "ÚLTIMA ACTIVIDAD", renderCell: (t) => <LatestDateInfo ticket={t} /> },
                        {
                            align: "right",
                            renderCell: (t) => (
                                <Link component={RouterLink} to={`/detail-ticket/${t.id}`} state={{ fromPath: location.pathname }} sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", textDecoration: "none", fontWeight: 600, fontSize: "12px", color: "primary.main" }}>
                                    {["assigned", "all"].includes(variant) ? "Gestionar" : "Ver"} <ArrowIcon sx={{ fontSize: 16, ml: 0.5 }} />
                                </Link>
                            )
                        }
                    ].filter(Boolean)}
                data={tickets}
                itemsPerPage={5}
                page={page}
                loading={pending}
                totalElements={totalElements}
                onPageChange={onPageChange}
                mobileRenderer={(ticket) => (
                    <TicketCardMobile 
                        key={ticket.id} 
                        ticket={ticket} 
                        variant={variant} 
                        fromPath={location.pathname} 
                    />
                )}
            />
            )}
        </Paper>
    );
 }
export default TicketTable;
