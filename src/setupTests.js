import React from "react";
import "@testing-library/jest-dom";
import { configure } from "@testing-library/react";

// findBy* and waitFor give up after 1000 ms by default. A first render (MUI + jsdom)
// takes about 450 ms in a full run and over 1500 ms on a busy machine.
configure({ asyncUtilTimeout: 5000 });

const localStorageMock = (() => {
  let store = {};
  return {
    getItem: (key) => store[key] ?? null,
    setItem: (key, value) => { store[key] = String(value); },
    removeItem: (key) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();

Object.defineProperty(globalThis, "localStorage", {
  value: localStorageMock,
  writable: true,
});