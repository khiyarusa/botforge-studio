import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import { I18nProvider } from "../i18n";
import { ValidationPanel } from "../editor/ValidationPanel";
import en from "../locales/en.json";
import { defaultSettings, normalizeSettings, SETTINGS_STORAGE_KEY } from "../settings";

describe("stage 21 settings, progress and motion", () => {
  it("keeps gentle sounds off by default and persists the Advanced toggle", async () => {
    expect(defaultSettings.gentleSounds).toBe(false);
    expect(normalizeSettings(null).gentleSounds).toBe(false);
    expect(normalizeSettings({ gentleSounds: true }).gentleSounds).toBe(true);
    expect(normalizeSettings({ gentleSounds: "yes" }).gentleSounds).toBe(false);

    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const dialog = screen.getByRole("dialog", { name: en.advanced.title });
    const toggle = within(dialog).getByRole("checkbox", {
      name: new RegExp(en.advanced.gentleSounds),
    });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(toggle).toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: en.advanced.done }));
    const saved = JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}") as {
      gentleSounds?: boolean;
    };
    expect(saved.gentleSounds).toBe(true);
  });

  it("shows a progress creature while project checking runs", () => {
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <ValidationPanel
          report={null}
          checking
          ir={{ irVersion: 5, projectId: "p", name: "P", blocks: [] }}
          onFocusBlock={() => undefined}
        />
      </I18nProvider>,
    );
    expect(screen.getByText(en.validation.checking)).toBeInTheDocument();
    expect(document.querySelector(".progress-creature .creature-blob")).not.toBeNull();
  });
});
