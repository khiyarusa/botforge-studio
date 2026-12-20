import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "./App";
import en from "./locales/en.json";
import fa from "./locales/fa.json";

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") {
    return [prefix];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("App foundation shell", () => {
  it("renders the English shell by default", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: en.app.title })).toBeInTheDocument();
    expect(screen.getByText(en.app.tagline)).toBeInTheDocument();
    expect(screen.getByText(en.app.foundationReady)).toBeInTheDocument();
  });

  it("switches to Persian and applies right-to-left layout", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: en.app.languageSwitch }));

    expect(screen.getByText(fa.app.tagline)).toBeInTheDocument();
    expect(screen.getByText(fa.app.foundationReady)).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(document.documentElement).toHaveAttribute("lang", "fa");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
  });

  it("keeps English and Persian locale files in parity", () => {
    expect(flattenKeys(fa).sort()).toEqual(flattenKeys(en).sort());
  });
});
