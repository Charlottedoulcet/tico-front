import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const doc = new DOMParser().parseFromString(readFileSync("index.html", "utf8"), "text/html");

describe("index.html", () => {
    it("declara la página como español", () => {
        expect(doc.documentElement.getAttribute("lang")).toBe("es");
    });

    it("el título de la pestaña es TiCo y solo hay uno", () => {
        const titles = doc.querySelectorAll("title");
        expect(titles).toHaveLength(1);
        expect(titles[0].textContent).toBe("TiCo");
    });
});
