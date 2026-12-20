import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  window.localStorage.clear();

  const root = document.documentElement;
  root.removeAttribute("lang");
  root.removeAttribute("dir");
  root.removeAttribute("data-theme");
  root.removeAttribute("data-text-size");
  root.removeAttribute("data-contrast");
  root.removeAttribute("data-reduced-motion");
  root.removeAttribute("data-font");
});
