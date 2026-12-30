import { Box, Typography, Button } from "@mui/material";

export default function ErrorPage() {
  return (
    <Box
      component="main"
      sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 2, minHeight: "100vh", textAlign: "center", p: 2 }}
    >
      <Typography component="h1" variant="h4">
        Algo ha salido mal
      </Typography>
      <Button variant="outlined" onClick={() => window.location.reload()}>
        Recargar
      </Button>
    </Box>
  );
}
