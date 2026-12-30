import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import ProtectedLayout from "../routes/ProtectedLayout.jsx";

vi.mock("../components/layout/Navbar", () => ({ default: () => <nav aria-label="Menú" /> }));
vi.mock("../components/layout/TopBar", () => ({ default: () => <header>barra</header> }));

// jsdom does not evaluate media queries, so read the emotion rules by hand.
const ruleValue = (el, prop, inMd) => {
  const classes = [...el.classList];
  let found;
  const visit = (rules, media) => {
    for (const rule of rules) {
      if (rule.media) {
        const text = rule.media.mediaText;
        visit(rule.cssRules, /min-width:\s*900px/.test(text) ? "md" : /min-width:\s*0(px)?\)/.test(text) ? null : "other");
      } else if (rule.selectorText && rule.style && media === (inMd ? "md" : null)) {
        const hit = classes.some((c) => rule.selectorText.split(",").some((s) => s.trim() === `.${c}`));
        const v = rule.style.getPropertyValue(prop);
        if (hit && v) found = v;
      }
    }
  };
  for (const sheet of document.styleSheets) visit(sheet.cssRules, null);
  return found;
};

const renderLayout = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={["/x"]}>
        <Routes>
          <Route element={<ProtectedLayout />}>
            <Route path="/x" element={<p>Contenido</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );

describe("ProtectedLayout", () => {
  it("en móvil el espacio bajo la AppBar es un solo margen de 64px", () => {
    renderLayout();
    const main = screen.getByRole("main");
    const inner = screen.getByText("Contenido").parentElement;
    const top = (el) => parseFloat(ruleValue(el, "margin-top", false) ?? "0");
    expect(top(main) + top(inner)).toBe(64);
  });

  it("desde md no hay margen superior", () => {
    renderLayout();
    const main = screen.getByRole("main");
    const inner = screen.getByText("Contenido").parentElement;
    expect(parseFloat(ruleValue(main, "margin-top", true) ?? "0")).toBe(0);
    expect(parseFloat(ruleValue(inner, "margin-top", true) ?? "0")).toBe(0);
  });
});
