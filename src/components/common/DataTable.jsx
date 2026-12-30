import { Paper, Box, Typography, CircularProgress, TableContainer, Table, TableHead, TableRow, TableCell, TableBody, Pagination } from "@mui/material";
import React, { useState } from "react";

// Server mode: pass page (1-based), totalElements and onPageChange; data is already the visible page.
const DataTable = ({ columns, data, mobileRenderer, itemsPerPage, resetKey = data, page, totalElements, onPageChange, loading = false, emptyMessage = "No hay resultados" }) => {
  const isServerMode = totalElements !== undefined;
  const [currentPage, setCurrentPage] = useState(1);
  // Vuelve a la página 1 cuando cambia resetKey (por defecto el dataset: nuevo filtro/búsqueda),
  // ajustado durante el render en vez de en un efecto para evitar el
  // parpadeo de una página obsoleta antes del repintado.
  const [prevKey, setPrevKey] = useState(resetKey);
  if (resetKey !== prevKey) {
    setPrevKey(resetKey);
    setCurrentPage(1);
  }

  const isPaginated = Boolean(itemsPerPage);
  const totalPages = isPaginated ? Math.ceil((isServerMode ? totalElements : data.length) / itemsPerPage) : 1;
  const pageData = isPaginated && !isServerMode
      ? data.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
      : data;
  // While loading, rows of an earlier request are hidden; the paginator stays.
  const visibleData = loading ? [] : pageData;
  const showEmpty = !loading && visibleData.length === 0;
  const emptyText = (
    <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic", textAlign: "center", py: 3 }}>
      {emptyMessage}
    </Typography>
  );
  return (
    <Box sx={{ width: '100%' }}>
      {mobileRenderer && (
        <Box sx={{ display: { xs: 'block', sm: 'none' }, p: 2 }}>
          {visibleData.map((row, index) => mobileRenderer(row, index))}
          {showEmpty && emptyText}
        </Box>
      )}
      <TableContainer sx={{ display: { xs: 'none', sm: 'block' }, overflowX: 'auto' }}>
          <Table sx={{ minWidth: 800 }}>
              <TableHead>
                  <TableRow>
                      {columns.map((col, i) => (
                           col && (
                             <TableCell key={i} align={col.align || "left"} sx={{ color: 'text.mid', fontWeight: 700 }}>
                                 {col.header}
                             </TableCell>
                           )
                      ))}
                  </TableRow>
              </TableHead>
              <TableBody>
                  {visibleData.map((row, rowIndex) => (
                      <TableRow key={row.id ?? rowIndex} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                          {columns.map((col, i) => (
                              col && (
                                <TableCell key={i} align={col.align || "left"}>
                                    {col.renderCell(row)}
                                </TableCell>
                              )
                          ))}
                      </TableRow>
                  ))}
              </TableBody>
          </Table>
      </TableContainer>
      {showEmpty && (
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>{emptyText}</Box>
      )}
      {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
              <CircularProgress size={28} aria-label="Cargando" />
          </Box>
      )}
      {isPaginated && totalPages > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2, borderTop: '1px solid', borderColor: 'border.soft' }}>
              <Pagination
                  count={totalPages}
                  page={isServerMode ? page : currentPage}
                  onChange={(_, newPage) => (isServerMode ? onPageChange(newPage) : setCurrentPage(newPage))}
                  color="primary"
                  size="small"
              />
          </Box>
      )}
    </Box>
  );
};
export default DataTable;