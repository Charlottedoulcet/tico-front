import { describe, it, expect } from "vitest";
import * as mod from "../utils/pluralize.js";

const pluralize = mod.pluralize ?? mod.default;

describe("pluralize", () => {
  it("devuelve el singular solo para 1", () => {
    expect(pluralize(1, "ticket", "tickets")).toBe("ticket");
  });

  it.each([0, 2, 23])("devuelve el plural para %i", (n) => {
    expect(pluralize(n, "ticket", "tickets")).toBe("tickets");
  });
});
