import { Link as RouterLink } from "react-router-dom";
import { Box, Typography, Button } from "@mui/material";
import { useAuth } from "../context/useAuth";

export default function NotFoundPage() {
  const { token, hasRole } = useAuth();
  const home = !token ? "/login" : hasRole("ADMIN") ? "/all-tickets" : "/my-tickets";

  return (
    <Box
      component="main"
      sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 2, minHeight: "100vh", textAlign: "center", p: 2 }}
    >
      <Typography component="h1" variant="h4">
        Página no encontrada
      </Typography>
      <Button component={RouterLink} to={home} variant="outlined">
        Ir al inicio
      </Button>
    </Box>
  );
}
