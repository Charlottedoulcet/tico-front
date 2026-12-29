import { Paper, Typography, Box, Divider } from "@mui/material";

const TicketClosingMessage = ({ closingMessage }) => {
  return (
    <Paper
      sx={{
        width: "100%",
        boxSizing: "border-box",
        borderRadius: 2,
        boxShadow: "var(--shadow)",
        border: "1px solid",
        borderColor: "var(--border)",
        backgroundColor: "var(--bg)",
        overflow: "hidden",
      }}
    >
      <Box sx={{ p: 1.5, backgroundColor: "background.paper" }}>
        <Typography
          variant="subtitle2"
          sx={{ fontWeight: 700, color: "text.primary" }}
        >
          Mensaje de cierre
        </Typography>
      </Box>
      <Divider sx={{ borderColor: "var(--border)" }} />
      <Box sx={{ p: 2, backgroundColor: "background.paper" }}>
        <Typography
          variant="body1"
          sx={{ whiteSpace: "pre-line", overflowWrap: "anywhere", color: "text.mid" }}
        >
          {closingMessage}
        </Typography>
      </Box>
    </Paper>
  );
};

export default TicketClosingMessage;
