import { Box, Typography, Button } from "@mui/material";

const LoadError = ({ onRetry, minHeight = "50vh" }) => (
    <Box sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 2, minHeight, textAlign: "center", p: 2 }}>
        <Typography role="alert" variant="body1" color="text.secondary">
            No se han podido cargar los datos.
        </Typography>
        <Button variant="outlined" onClick={onRetry}>Reintentar</Button>
    </Box>
);

export default LoadError;
