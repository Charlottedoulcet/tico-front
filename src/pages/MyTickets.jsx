import { Box, Button } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { pluralize } from "../utils/pluralize";
import React, { useCallback, useEffect, useState } from "react";
import { ticketService } from "../services/ticketService";
import PageHeader from "../components/common/PageHeader";
import TicketTable from "../components/myTickets/TicketTable";
import StatCards from "../components/myTickets/StatCards";
import LoadingScreen from "../components/common/LoadingScreen";
import LoadError from "../components/common/LoadError";
import { useServerFetch } from "../hooks/useProgressiveFetch";

const PAGE_SIZE = 5;
const countOf = (filter) => ({ ...filter, page: 0, size: 1 });
const SEARCH_DEBOUNCE_MS = 300;
const ACTIVE_STATUS = "OPEN,IN_PROGRESS";
const LIST_BY_VIEW = { assigned: "getAssignedTickets", all: "getAllTickets", default: "getMyTickets" };
// "unassigned" is a filter sorted by most recent, not a sort of its own.
const SORT_BY_OPTION = {
  recent: "updatedAt,desc",
  oldest: "updatedAt,asc",
  priority: "priority,desc",
  status: "status,asc",
  unassigned: "updatedAt,desc",
};

const useDebouncedValue = (value, delay) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
};

// State and server request of one table. The page goes back to 1 whenever search or sort change.
const useTicketTable = (listTickets, status) => {
  const [sortOption, setSortOption] = useState("recent");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), SEARCH_DEBOUNCE_MS);
  const queryKey = `${sortOption}|${search}`;
  const [pageState, setPageState] = useState({ index: 0, key: queryKey });
  // A new query always starts on page 1; adjusted while rendering so going back to an old query does not revive its page.
  if (pageState.key !== queryKey) setPageState({ index: 0, key: queryKey });
  const pageIndex = pageState.key === queryKey ? pageState.index : 0;

  const fetchPage = useCallback(
    () => listTickets({
      page: pageIndex,
      size: PAGE_SIZE,
      status,
      sort: SORT_BY_OPTION[sortOption],
      search: search || undefined,
      unassigned: sortOption === "unassigned" ? true : undefined,
    }),
    [listTickets, pageIndex, status, sortOption, search]
  );
  const { result, pending, loading, error, failed, refetch } = useServerFetch(fetchPage);

  return {
    loading,
    error,
    refetch,
    total: result?.totalElements ?? 0,
    tableProps: {
      tickets: result?.content ?? [],
      pending,
      totalElements: result?.totalElements ?? 0,
      page: pageIndex + 1,
      loadFailed: failed,
      onRetry: refetch,
      onPageChange: (newPage) => setPageState({ index: newPage - 1, key: queryKey }),
      searchQuery: searchInput,
      onSearchChange: setSearchInput,
      sortOption,
      onSortChange: setSortOption,
    },
  };
};

const MyTicketsContent = ({ viewType = "default" }) => {
  const navigate = useNavigate();
  const isAll = viewType === "all";
  const listTickets = ticketService[LIST_BY_VIEW[viewType] ?? LIST_BY_VIEW.default];

  const active = useTicketTable(listTickets, ACTIVE_STATUS);
  const closed = useTicketTable(listTickets, "CLOSED");

  // One independent size=1 request per card; only totalElements is read.
  const fetchOpen = useCallback(async () => (await listTickets(countOf({ status: "OPEN" }))).totalElements, [listTickets]);
  const fetchInProgress = useCallback(async () => (await listTickets(countOf({ status: "IN_PROGRESS" }))).totalElements, [listTickets]);
  const fetchClosed = useCallback(async () => (await listTickets(countOf({ status: "CLOSED" }))).totalElements, [listTickets]);
  const fetchUnassigned = useCallback(
    async () => (isAll ? (await listTickets(countOf({ unassigned: true }))).totalElements : null),
    [listTickets, isAll]
  );
  const open = useServerFetch(fetchOpen);
  const inProgress = useServerFetch(fetchInProgress);
  const closedCount = useServerFetch(fetchClosed);
  const unassigned = useServerFetch(fetchUnassigned);
  const cards = [
    { label: "Abiertos", color: "primary.main", ...open },
    { label: "En curso", color: "secondary.main", ...inProgress },
    { label: "Cerrados", color: "text.subtle", ...closedCount },
    ...(isAll ? [{ label: "Sin asignar", color: "success.main", ...unassigned }] : []),
  ];
  const stats = cards.map(({ label, color, result }) => ({ label, color, value: result ?? "-" }));
  const retryCards = () => cards.filter((card) => card.error).forEach((card) => card.refetch());

  const pageTitles = {
    assigned: "Tickets Asignados",
    all: "Todos los tickets",
    default: "Mis tickets"
  };

  const currentTitle = pageTitles[viewType] || pageTitles.default;

  const buttonText = viewType === "default" ? "Nuevo ticket" : null;

  const retry = () => {
    active.refetch();
    closed.refetch();
  };

  return (
    <Box>
      {active.loading || closed.loading ? (
         <LoadingScreen />
      ) : active.error || closed.error ? (
         <LoadError onRetry={retry} />
      ) : (
        <>
          <PageHeader
            title={currentTitle}
            subtitle={isAll ? "Panel de administración · gestión global de incidencias" : `${active.total} ${pluralize(active.total, "ticket activo", "tickets activos")} · ${closed.total} cerrados`}
            actionText={buttonText}
            onActionClick={() => navigate("/tickets")}
          />

          {cards.some((card) => card.error) && (
            <Button onClick={retryCards} sx={{ mb: 2 }}>Reintentar contadores</Button>
          )}
          <StatCards stats={stats}  />

          <TicketTable
            title="Tickets activos"
            {...active.tableProps}
            showFilter={true}
            variant={viewType}
          />
          <TicketTable
            title="Tickets cerrados"
            {...closed.tableProps}
            showFilter={false}
            variant={viewType}
          />
        </>
      )}
    </Box>
  );
};

// Keyed by viewType so the tables' state and requests reset together when the list changes.
const MyTickets = ({ viewType = "default" }) => (
  <MyTicketsContent key={viewType} viewType={viewType} />
);
export default MyTickets;
