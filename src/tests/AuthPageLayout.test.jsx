import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import AuthPageLayout from "../components/common/AuthPageLayout.jsx";

const renderLayout = () =>
  render(
    <ThemeProvider theme={theme}>
      <AuthPageLayout>
        <p>Contenido</p>
      </AuthPageLayout>
    </ThemeProvider>
  );

describe("AuthPageLayout", () => {
  it("renders its children inside the main landmark", () => {
    renderLayout();
    expect(screen.getByRole("main")).toContainElement(screen.getByText("Contenido"));
  });

  it("keeps the padding inside the viewport width and lets the section shrink", () => {
    renderLayout();
    expect(getComputedStyle(screen.getByRole("main")).boxSizing).toBe("border-box");
    const section = screen.getByText("Contenido").parentElement;
    expect(getComputedStyle(section).minWidth).toBe("0px");
  });
});
