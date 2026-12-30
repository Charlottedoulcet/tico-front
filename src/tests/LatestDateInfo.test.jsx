import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import LatestDateInfo from "../components/myTickets/LatestDateInfo.jsx";

const renderInfo = (ticket, compact) =>
  render(
    <ThemeProvider theme={theme}>
      <LatestDateInfo ticket={ticket} compact={compact} />
    </ThemeProvider>
  );

const base = { createdAt: "2026-03-05T10:00:00", updatedAt: "2026-03-05T10:00:00" };

describe("LatestDateInfo", () => {
  it("variante normal: la última fecha como dd/mm/aaaa", () => {
    renderInfo({ ...base, updatedAt: "2026-04-07T10:00:00" });
    expect(screen.getByText("07/04/2026")).toBeInTheDocument();
  });

  it("variante compacta: etiqueta Modificado y fecha dd/mm/aaaa", () => {
    renderInfo({ ...base, updatedAt: "2026-04-07T10:00:00" }, true);
    expect(screen.getByText(/Modificado: 07\/04\/2026/)).toBeInTheDocument();
  });

  it("compacta: usa Creado cuando es la más reciente", () => {
    renderInfo({ createdAt: "2026-03-05T10:00:00", updatedAt: "2026-03-01T10:00:00" }, true);
    expect(screen.getByText(/Creado: 05\/03\/2026/)).toBeInTheDocument();
  });

  it("compacta: usa Cerrado cuando es la más reciente", () => {
    renderInfo({ ...base, updatedAt: "2026-04-07T10:00:00", closedAt: "2026-05-09T10:00:00" }, true);
    expect(screen.getByText(/Cerrado: 09\/05\/2026/)).toBeInTheDocument();
  });
});
