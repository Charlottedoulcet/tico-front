import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import ProtectedLayout from "../routes/ProtectedLayout.jsx";

vi.mock("../components/layout/Navbar", () => ({ default: () => <nav aria-label="Menú" /> }));
vi.mock("../components/layout/TopBar", () => ({
  default: ({ breadcrumbs = [] }) => (
    <header>
      barra
      {breadcrumbs.map((b) => (b.href ? <a key={b.label} href={b.href}>{b.label}</a> : <span key={b.label}>{b.label}</span>))}
    </header>
  ),
}));

let mockAdmin = false;
vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ hasRole: (r) => mockAdmin && r === "ADMIN" }),
}));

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

  it("en móvil el logo TICO está junto al botón de menú, con tamaño y color legibles", () => {
    renderLayout();
    const menu = screen.getByRole("button", { name: "Abrir menú" });
    const logo = screen.getByRole("img", { name: "Tico" });
    expect(menu.parentElement).toContainElement(logo);

    // The logo letters use the light variant, readable on navbar.bg, and a real size.
    const letters = logo.firstElementChild;
    expect(letters).toHaveTextContent("Tic");
    expect(letters).toHaveStyle({ color: theme.palette.secondary.contrastText });
    expect(parseFloat(ruleValue(letters, "font-size", false))).toBeGreaterThanOrEqual(24);
  });

  describe("Volver a la lista", () => {
    beforeEach(() => {
      mockAdmin = false;
    });

    const renderDetail = (state) =>
      render(
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={[{ pathname: "/detail-ticket/5", state }]}>
            <Routes>
              <Route element={<ProtectedLayout />}>
                <Route path="/detail-ticket/:id" element={<p>Contenido</p>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

    it("un admin que entra por URL vuelve a /all-tickets", () => {
      mockAdmin = true;
      renderDetail();
      expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", "/all-tickets");
    });

    it("un no admin que entra por URL vuelve a /my-tickets", () => {
      renderDetail();
      expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", "/my-tickets");
    });

    it("con state.fromPath usa fromPath", () => {
      mockAdmin = true;
      renderDetail({ fromPath: "/assigned" });
      expect(screen.getByRole("link", { name: "Volver a la lista" })).toHaveAttribute("href", "/assigned");
    });
  });
});
