import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "./App";
import en from "./locales/en.json";
import fa from "./locales/fa.json";
import { RECENT_PROJECTS_STORAGE_KEY } from "./projects";
import { SETTINGS_STORAGE_KEY } from "./settings";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

function flattenEntries(value: unknown, prefix = ""): Array<[string, string]> {
  if (typeof value === "string") {
    return [[prefix, value]];
  }

  if (value === null || typeof value !== "object") {
    return [];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenEntries(child, prefix ? `${prefix}.${key}` : key),
  );
}

function uniqueSorted(items: readonly string[]): string[] {
  return [...new Set(items)].sort();
}

describe("BotForge Studio stage 01 shell", () => {
  it("opens on a calm English home with big cards and no advanced panel", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("heading", { name: en.app.homeTitle })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: new RegExp(en.cards.continueTitle) }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: new RegExp(en.cards.learnTitle) }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: new RegExp(en.cards.templatesTitle) }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    expect(
      screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: new RegExp(en.cards.examplesTitle) }),
    ).toBeInTheDocument();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("lang", "en");
    expect(document.documentElement).toHaveAttribute("dir", "ltr");
  });

  it("lets a beginner create a bot in two clicks and continue it later", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    expect(screen.getByRole("heading", { name: en.newProject.title })).toBeInTheDocument();
    expect(screen.getByLabelText(en.newProject.nameLabel)).toHaveValue(en.newProject.defaultName);

    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    expect(screen.getByRole("heading", { name: en.newProject.defaultName })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: en.editor.emptyTitle })).toBeInTheDocument();

    const stored = JSON.parse(
      window.localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY) ?? "[]",
    ) as Array<{ name: string }>;
    expect(stored[0]?.name).toBe(en.newProject.defaultName);

    unmount();
    render(<App />);

    const continueCard = screen.getByRole("button", { name: new RegExp(en.cards.continueTitle) });
    expect(continueCard).toHaveTextContent(en.newProject.defaultName);

    await user.click(continueCard);
    expect(screen.getByRole("heading", { name: en.newProject.defaultName })).toBeInTheDocument();
  });

  it("supports templates and examples as one-click starting points", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));

    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }));
    expect(screen.getByRole("heading", { name: en.templates.title })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Use Welcome bot" }));
    expect(screen.getByLabelText(en.newProject.nameLabel)).toHaveValue(en.templates.welcomeName);
    expect(
      screen.getByText(en.newProject.templateNote.replace("{{name}}", "Welcome bot")),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    expect(screen.getByRole("heading", { name: en.templates.welcomeName })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.examplesTitle) }));
    expect(await screen.findByRole("heading", { name: en.examples.title })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try Echo bot" }));
    expect(screen.getByRole("heading", { name: "Echo bot" })).toBeInTheDocument();
    const savedProjects = JSON.parse(
      window.localStorage.getItem(RECENT_PROJECTS_STORAGE_KEY) ?? "[]",
    ) as Array<{ name: string; sourceKind: string; sourceId: string }>;
    expect(savedProjects[0]).toMatchObject({
      name: "Echo bot",
      sourceKind: "example",
      sourceId: "echo",
    });
  });

  it("shows a friendly empty state for continue and starts from learn", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.continueTitle) }));
    expect(screen.getByRole("heading", { name: en.recent.emptyTitle })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.recent.newProject }));
    expect(screen.getByRole("heading", { name: en.newProject.title })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.learnTitle) }));
    expect(await screen.findByRole("heading", { name: en.learn.title })).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.learn.start }));
    expect(
      screen.getAllByRole("heading", { name: en.learning.lessons["first-bot"].title }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(en.learning.coachTitle)).toBeInTheDocument();
  });

  it("switches to Persian with right-to-left layout and full translations", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: en.app.languageSwitchLabel }));

    expect(screen.getByRole("heading", { name: fa.app.homeTitle })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("lang", "fa");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("button", { name: new RegExp(fa.cards.newTitle) })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: new RegExp(fa.cards.newTitle) }));
    expect(screen.getByLabelText(fa.newProject.nameLabel)).toHaveValue(fa.newProject.defaultName);
    expect(screen.getByRole("button", { name: fa.newProject.create })).toBeInTheDocument();
  });

  it("opens advanced settings behind one button and returns focus on Escape", async () => {
    const user = userEvent.setup();
    render(<App />);

    const advancedButton = screen.getByRole("button", { name: en.app.advanced });
    await user.click(advancedButton);

    const dialog = screen.getByRole("dialog", { name: en.advanced.title });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.advanced.close })).toHaveFocus();

    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(screen.getByRole("button", { name: en.advanced.done })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: en.advanced.close })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(advancedButton).toHaveFocus();
  });

  it("applies accessibility, theme and font settings and persists them", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.click(screen.getByRole("button", { name: en.app.themeToDark }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");

    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const dialog = screen.getByRole("dialog", { name: en.advanced.title });

    await user.click(
      within(dialog).getByRole("checkbox", { name: new RegExp(en.advanced.contrast) }),
    );
    expect(document.documentElement).toHaveAttribute("data-contrast", "high");

    await user.click(
      within(dialog).getByRole("checkbox", { name: new RegExp(en.advanced.reduceMotion) }),
    );
    expect(document.documentElement).toHaveAttribute("data-reduced-motion", "true");

    await user.click(within(dialog).getByRole("radio", { name: en.advanced.sizeXLarge }));
    expect(document.documentElement).toHaveAttribute("data-text-size", "xlarge");

    await user.selectOptions(within(dialog).getByLabelText(en.advanced.font), "vazirmatn");
    expect(document.documentElement).toHaveAttribute("data-font", "vazirmatn");

    await user.click(within(dialog).getByRole("button", { name: en.advanced.done }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const saved = JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}") as {
      theme?: string;
      highContrast?: boolean;
      reduceMotion?: boolean;
      textSize?: string;
      font?: string;
    };
    expect(saved).toMatchObject({
      theme: "dark",
      highContrast: true,
      reduceMotion: true,
      textSize: "xlarge",
      font: "vazirmatn",
    });

    unmount();
    render(<App />);

    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.documentElement).toHaveAttribute("data-contrast", "high");
    expect(document.documentElement).toHaveAttribute("data-reduced-motion", "true");
    expect(document.documentElement).toHaveAttribute("data-text-size", "xlarge");
    expect(document.documentElement).toHaveAttribute("data-font", "vazirmatn");
  });

  it("uses Persian numerals when the option is enabled and resets settings", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const dialog = screen.getByRole("dialog", { name: en.advanced.title });
    await user.click(
      within(dialog).getByRole("checkbox", { name: new RegExp(en.advanced.contrast) }),
    );
    await user.click(
      within(dialog).getByRole("checkbox", { name: new RegExp(en.advanced.persianNumerals) }),
    );
    await user.click(within(dialog).getByRole("button", { name: en.advanced.done }));

    await user.click(screen.getByRole("button", { name: en.app.languageSwitchLabel }));
    await user.click(screen.getByRole("button", { name: new RegExp(fa.cards.learnTitle) }));
    expect(screen.getByText("۱")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: fa.app.advanced }));
    const faDialog = screen.getByRole("dialog", { name: fa.advanced.title });
    await user.click(within(faDialog).getByRole("button", { name: fa.advanced.reset }));

    expect(document.documentElement).toHaveAttribute("data-contrast", "normal");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.documentElement).toHaveAttribute("lang", "fa");
  });

  it("keeps English and Persian locale files in parity with matching placeholders", () => {
    const enEntries = flattenEntries(en);
    const faEntries = flattenEntries(fa);

    expect(faEntries.map(([key]) => key).sort()).toEqual(enEntries.map(([key]) => key).sort());
    expect(
      uniqueSorted(enEntries.map(([, value]) => value)).every((value) => value.trim().length > 0),
    ).toBe(true);
    expect(
      uniqueSorted(faEntries.map(([, value]) => value)).every((value) => value.trim().length > 0),
    ).toBe(true);

    const placeholderPattern = /\{\{(\w+)\}\}/g;
    const faMap = new Map(faEntries);

    for (const [key, value] of enEntries) {
      const enPlaceholders = uniqueSorted(
        [...value.matchAll(placeholderPattern)].map((match) => match[1] ?? ""),
      );
      const faPlaceholders = uniqueSorted(
        [...(faMap.get(key) ?? "").matchAll(placeholderPattern)].map((match) => match[1] ?? ""),
      );
      expect(faPlaceholders, `placeholder parity for ${key}`).toEqual(enPlaceholders);
    }
  });
});
