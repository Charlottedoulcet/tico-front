import { Box } from "@mui/material";
import { useNavigate } from "react-router-dom";
import React, { useCallback, useEffect, useState } from "react";
import { ticketService } from "../services/ticketService";
import PageHeader from "../components/common/PageHeader";
import TicketTable from "../components/myTickets/TicketTable";
import StatCards from "../components/myTickets/StatCards";
import LoadingScreen from "../components/common/LoadingScreen";
import LoadError from "../components/common/LoadError";
import { useServerFetch } from "../hooks/useProgressiveFetch";

const PAGE_SIZE = 5;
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
  const { result, loading, error, refetch } = useServerFetch(fetchPage);

  return {
    loading,
    error,
    refetch,
    total: result?.totalElements ?? 0,
    tableProps: {
      tickets: result?.content ?? [],
      totalElements: result?.totalElements ?? 0,
      page: pageIndex + 1,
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

  // One size=1 request per card; only totalElements is read.
  const fetchCounts = useCallback(async () => {
    const filters = [{ status: "OPEN" }, { status: "IN_PROGRESS" }, { status: "CLOSED" }, ...(isAll ? [{ unassigned: true }] : [])];
    const pages = await Promise.all(filters.map((filter) => listTickets({ page: 0, size: 1, ...filter })));
    return pages.map((page) => page.totalElements);
  }, [listTickets, isAll]);
  const { result: counts } = useServerFetch(fetchCounts);

  const stats = [
    { label: "Abiertos", value: counts?.[0] ?? "-", color: "primary.main" },
    { label: "En curso", value: counts?.[1] ?? "-", color: "secondary.main" },
    { label: "Cerrados", value: counts?.[2] ?? "-", color: "text.subtle" },
    ...(isAll ? [{ label: "Sin asignar", value: counts?.[3] ?? "-", color: "success.main" }] : []),
  ];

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
            subtitle={isAll ? "Panel de administración · gestión global de incidencias" : `${active.total} tickets activos · ${closed.total} cerrados`}
            actionText={buttonText}
            onActionClick={() => navigate("/tickets")}
          />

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
