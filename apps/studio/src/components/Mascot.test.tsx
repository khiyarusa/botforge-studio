import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import { defaultSettings, saveSettings } from "../settings";
import { MascotHost } from "./Mascot";
import { ProgressCreature } from "./ProgressCreature";

describe("studio mascot and progress creatures", () => {
  it("celebrates the first export once with confetti, is dismissible and non-blocking", () => {
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <MascotHost />
      </I18nProvider>,
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("botforge:first-export"));
    });
    expect(screen.getByRole("status")).toHaveTextContent(en.mascot.celebrate);
    expect(document.querySelectorAll(".confetti-layer > span")).toHaveLength(18);

    fireEvent.click(screen.getByRole("button", { name: en.mascot.close }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("botforge:first-export"));
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("botforge:mascot-hint"));
    });
    expect(screen.getByRole("status")).toHaveTextContent(en.mascot.hint);

    act(() => {
      window.dispatchEvent(new Event("botforge:mascot-worry"));
    });
    expect(screen.getByRole("status")).toHaveTextContent(en.mascot.worry);
  });

  it("respects reduced motion for confetti", () => {
    saveSettings({ ...defaultSettings, reduceMotion: true });
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <MascotHost />
      </I18nProvider>,
    );
    act(() => {
      window.dispatchEvent(new Event("botforge:first-export"));
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "اولین رباتت خروجی گرفت! دستت درد نکنه — یک ربات واقعی تلگرام ساختی.",
    );
    expect(document.querySelector(".confetti-layer")).toBeNull();
  });

  it("renders labelled status creatures and decorative ones hidden from assistive tech", () => {
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <ProgressCreature label="Checking your project…" />
        <ProgressCreature decorative />
      </I18nProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Checking your project…");
    expect(document.querySelectorAll(".creature-blob")).toHaveLength(2);
    expect(document.querySelectorAll("[aria-hidden='true'] .creature-blob")).toHaveLength(1);
  });
});
