import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { SETTINGS_STORAGE_KEY } from "../settings";
import {
  MIRRORED_RTL_ICONS,
  STUDIO_THEMES,
  TYPE_SCALE,
  V5_REVIEW_CHECKLIST,
  iconTransform,
  logicalAlign,
  logicalMarginStart,
  motionMode,
  themeScope,
} from "../v5/design";

const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
const tokens = readFileSync(resolve(process.cwd(), "../../packages/ui/src/tokens.css"), "utf8");

describe("stage 57 alive design system, accessibility and RTL", () => {
  it("keeps one token source for clay, themes, motion, typography and RTL", () => {
    expect(STUDIO_THEMES).toEqual(["light", "dark", "high-contrast"]);
    expect(themeScope("dark")).toEqual({ "data-theme": "dark", "data-contrast": "normal" });
    expect(themeScope("high-contrast")).toEqual({ "data-theme": "light", "data-contrast": "high" });
    expect(themeScope("light")).toEqual({ "data-theme": "light", "data-contrast": "normal" });
    expect(motionMode(false)).toBe("full");
    expect(motionMode(true)).toBe("reduced");
    expect(motionMode(false, "none")).toBe("none");
    expect(logicalAlign("rtl")).toBe("right");
    expect(logicalMarginStart("rtl", 12)).toEqual({ marginRight: 12 });
    expect(logicalMarginStart("ltr", 12)).toEqual({ marginLeft: 12 });
    expect(iconTransform("rtl", "arrow")).toBe("scaleX(-1)");
    expect(iconTransform("rtl", "settings")).toBe("none");
    expect(iconTransform("ltr", "arrow")).toBe("none");
    expect(MIRRORED_RTL_ICONS.length).toBeGreaterThanOrEqual(3);
    expect(TYPE_SCALE.numeric).toBe("tabular-nums");

    expect(tokens).toContain("--motion-fast");
    expect(tokens).toContain("--ease-bounce");
    expect(tokens).toContain("--shadow-clay");
    expect(tokens).toContain('data-contrast="high"');
    expect(tokens).toContain("prefers-reduced-motion: reduce");
    expect(styles).toContain("font-variant-numeric: tabular-nums");
    expect(styles).toContain(":focus-visible");
    expect(styles).toContain("min-height: 44px");
    expect(styles).toMatch(/\[dir="rtl"\][\s\S]*scaleX\(-1\)/);
    expect(styles).toContain("overflow-wrap: break-word");
    expect(styles).toContain("min-width: 0");
    for (const item of V5_REVIEW_CHECKLIST) {
      expect(item.en.length).toBeGreaterThan(0);
      expect(item.fa.length).toBeGreaterThan(0);
      expect(item.required).toBe(true);
    }
  });

  it("supports a full keyboard path on the new home, intent wizard, palette and Persian RTL", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ mode: "pro" }));
    const view = render(<App />);
    const newButton = screen.getByRole("button", { name: new RegExp(en.cards.newTitle) });
    newButton.focus();
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("heading", { name: en.newProject.intentTitle }),
    ).toBeInTheDocument();
    const intentButton = screen.getAllByRole("button", { pressed: false })[0]!;
    intentButton.focus();
    await user.keyboard("{Enter}");
    expect(intentButton).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText(en.newProject.nameLabel)).toHaveValue("Shop bot");

    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    await user.keyboard("{Control>}k{/Control}");
    const palette = await screen.findByRole("dialog", { name: en.palette.title });
    const input = within(palette).getByRole("searchbox");
    await user.type(input, "زبان");
    expect(within(palette).getByRole("option")).toBeInTheDocument();
    await user.keyboard("{ArrowDown}{ArrowUp}{Escape}");
    expect(screen.queryByRole("dialog", { name: en.palette.title })).not.toBeInTheDocument();
    view.unmount();

    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ mode: "pro", locale: "fa", highContrast: true }),
    );
    render(<App />);
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("heading", { name: fa.app.homeTitle })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: fa.home.moreChoices })).toBeInTheDocument();
  });
});
