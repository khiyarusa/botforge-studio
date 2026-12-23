import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { magneticFeedback, magneticAdjustment, SNAP_SETTLE_CLASS } from "../editor/canvas-feel";
import { Header } from "./Header";

const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

describe("stage 46 UX polish and tidy design system", () => {
  it("shows visible labels next to every header action and switches theme", async () => {
    const user = userEvent.setup();
    const onToggleTheme = vi.fn();
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <Header
          theme="light"
          advancedOpen={false}
          advancedButtonRef={{ current: null }}
          onToggleLanguage={() => undefined}
          onToggleTheme={onToggleTheme}
          onOpenAdvanced={() => undefined}
        />
      </I18nProvider>,
    );
    const themeButton = screen.getByRole("button", { name: en.app.themeToDark });
    expect(themeButton).toHaveTextContent(en.app.themeLabelDark);
    expect(screen.getByRole("button", { name: en.app.advanced })).toHaveTextContent(
      en.app.advanced,
    );
    expect(screen.getByRole("button", { name: en.app.languageSwitchLabel })).toHaveTextContent(
      en.app.languageSwitchLabel,
    );
    await user.click(themeButton);
    expect(onToggleTheme).toHaveBeenCalledTimes(1);
  });

  it("renders Persian header labels and RTL-safe text", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <Header
          theme="dark"
          advancedOpen={false}
          advancedButtonRef={{ current: null }}
          onToggleLanguage={() => undefined}
          onToggleTheme={() => undefined}
          onOpenAdvanced={() => undefined}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: fa.app.themeToLight })).toHaveTextContent(
      fa.app.themeLabelLight,
    );
  });

  it("adds a magnetic spring settle cue that respects reduced motion", () => {
    expect(SNAP_SETTLE_CLASS).toBe("botforge-snap-settling");
    expect(magneticFeedback(magneticAdjustment({ x: 101, y: 99 }, [{ x: 100, y: 100 }]))).toBe(
      "snap",
    );
    expect(magneticFeedback(magneticAdjustment({ x: 900, y: 900 }, [{ x: 0, y: 0 }]))).toBe("none");
    expect(styles).toContain(".botforge-snap-settling");
    expect(styles).toContain("prefers-reduced-motion: reduce");
    expect(styles).toMatch(/\.header-button \{[\s\S]*?min-height: 44px;/);
  });
});
