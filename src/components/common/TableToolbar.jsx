import { useId } from "react";
import { Box, Typography, TextField, InputAdornment, Select, MenuItem, Link, FormControl, InputLabel } from "@mui/material";
import { Search as SearchIcon } from "@mui/icons-material";
const TableToolbar = ({
    title, showFilter = false, searchQuery = "", onSearchChange, searchPlaceholder = "Buscar...", searchLabel = searchPlaceholder,
    sortOption = "", onSortChange, sortOptions = [], sortLabel = "Filtrar"}) => {
    const sortId = useId();
    return (
        <Box component="header" sx={{ px: 3, py: 2, display: "flex", flexDirection: { xs: 'column', sm: 'row' }, justifyContent: "space-between", alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2, borderBottom: "1px solid", borderColor: "border.soft" }}>
            <Typography variant="h2" sx={{ fontSize: '1.1rem', color: 'text.primary', fontWeight: 700 }}>
                {title}
            </Typography>
            {showFilter ? (
                <Box role="search" aria-label={`Filtros para ${title}`} sx={{ display: 'flex', gap: 2, width: { xs: '100%', sm: 'auto' }, flexDirection: { xs: 'column', sm: 'row' } }}>
                    <TextField
                        size="small"
                        placeholder={searchPlaceholder}
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        slotProps={{
                            htmlInput: { "aria-label": searchLabel },
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon sx={{ fontSize: 18, color: 'text.mid' }} />
                                    </InputAdornment>
                                ),
                            }
                        }}
                        sx={{ minWidth: { xs: 0, sm: 200 } }}
                    />
                    {sortOptions.length > 0 && (
                        <FormControl size="small" sx={{ minWidth: { xs: 0, sm: 150 } }}>
                            <InputLabel id={`${sortId}-label`}>{sortLabel}</InputLabel>
                            <Select
                                labelId={`${sortId}-label`}
                                label={sortLabel}
                                value={sortOption}
                                onChange={(e) => onSortChange(e.target.value)}
                                sx={{ fontSize: "12px" }}
                            >
                                {sortOptions.map((opt) => (
                                    <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    )}
                </Box>
            ) : (null)
            }
        </Box>
    );
};
export default TableToolbar;