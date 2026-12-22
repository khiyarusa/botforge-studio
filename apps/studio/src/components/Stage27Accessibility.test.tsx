import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { defaultSettings, type AppSettings } from "../settings";
import { AdvancedPanel } from "./AdvancedPanel";

function renderPanel(locale: "en" | "fa", onChange = vi.fn()) {
  const settings: AppSettings = { ...defaultSettings, locale };
  render(
    <I18nProvider locale={locale} persianNumerals={false} calendar={settings.calendar}>
      <AdvancedPanel
        settings={settings}
        onChange={onChange}
        onClose={() => undefined}
        onReset={() => undefined}
      />
    </I18nProvider>,
  );
  return onChange;
}

describe("stage 27 accessibility settings", () => {
  it("exposes six languages, calendar selection and color-safe block palette in English", async () => {
    const user = userEvent.setup();
    const onChange = renderPanel("en");
    const dialog = screen.getByRole("dialog", { name: en.advanced.title });
    const language = within(dialog).getByLabelText(en.advanced.language);
    expect(
      Array.from((language as HTMLSelectElement).options).map((option) => option.value),
    ).toEqual(["en", "fa", "es", "de", "tr", "ar", "fr", "pt"]);
    await user.selectOptions(language, "es");
    expect(onChange).toHaveBeenCalledWith({ locale: "es" });

    const calendar = within(dialog).getByLabelText(en.advanced.calendar);
    expect(within(dialog).getByTestId("calendar-preview")).toHaveTextContent(
      /Today:.*2026|Today:.*\d{4}/,
    );
    await user.selectOptions(calendar, "jalali");
    expect(onChange).toHaveBeenCalledWith({ calendar: "jalali" });

    const colorblind = within(dialog).getByRole("radio", { name: en.advanced.colorblind });
    await user.click(colorblind);
    expect(onChange).toHaveBeenCalledWith({ blockPalette: "colorblind" });
  });

  it("shows Persian labels and RTL settings controls", () => {
    renderPanel("fa");
    const dialog = screen.getByRole("dialog", { name: fa.advanced.title });
    expect(within(dialog).getByLabelText(fa.advanced.calendar)).toBeInTheDocument();
    expect(within(dialog).getByTestId("calendar-preview").textContent).toContain("امروز");
  });
});
