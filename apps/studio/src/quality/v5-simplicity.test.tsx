import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { INTENT_GOALS } from "../v5/intents";
import { EMPTY_STATES } from "../v5/empty-states";
import {
  PALETTE_BLOCK_ALIASES,
  searchPaletteCommands,
  type PaletteCommand,
} from "../v5/command-palette";
import { SETTINGS_STORAGE_KEY } from "../settings";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ mode: "pro" }));
});

describe("stage 51 intent-first simplicity", () => {
  it("shows exactly three primary home choices and hides other ways behind progressive disclosure", async () => {
    const user = userEvent.setup();
    render(<App />);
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
    expect(
      screen.queryByRole("button", { name: new RegExp(en.cards.examplesTitle) }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    expect(
      screen.getByRole("button", { name: new RegExp(en.cards.templatesTitle) }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: new RegExp(en.cards.examplesTitle) }),
    ).toBeInTheDocument();
  });

  it("creates a working shop starter from the plain-language intent wizard in under a minute", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    expect(
      await screen.findByRole("heading", { name: en.newProject.intentTitle }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll(".intent-panel > .intent-grid .intent-card")).toHaveLength(3);
    await user.click(screen.getByText(en.newProject.moreGoals));
    expect(container.querySelectorAll(".more-goals .intent-card")).toHaveLength(3);
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(6);
    await user.click(screen.getByRole("button", { name: new RegExp(INTENT_GOALS[0]!.title.en) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    expect(
      await screen.findByRole("heading", { name: INTENT_GOALS[0]!.title.en }),
    ).toBeInTheDocument();
    expect(document.querySelector(".editor-header")).not.toBeNull();
  });

  it("supports Persian intent wizard and translated home tools", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ mode: "pro", locale: "fa" }),
    );
    render(<App />);
    expect(screen.getByRole("button", { name: fa.home.moreChoices })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: new RegExp(fa.cards.newTitle) }));
    expect(
      await screen.findByRole("heading", { name: fa.newProject.intentTitle }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: new RegExp(INTENT_GOALS[2]!.title.fa) }));
    await user.click(screen.getByRole("button", { name: fa.newProject.create }));
    expect(
      await screen.findByRole("heading", { name: INTENT_GOALS[2]!.title.fa }),
    ).toBeInTheDocument();
  });

  it("opens the universal command palette with Ctrl+K, finds Persian aliases, settings, lessons and files", async () => {
    const user = userEvent.setup();
    render(<App />);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    const palette = await screen.findByRole("dialog", { name: en.palette.title });
    const input = within(palette).getByRole("searchbox", { name: en.palette.placeholder });
    await user.type(input, "ارسال عکس");
    expect(await within(palette).findByText(en.blocks.send_media.name)).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "language");
    expect(await within(palette).findByText(en.app.languageSwitchLabel)).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: en.palette.title })).not.toBeInTheDocument();
  });

  it("scores fuzzy palette commands and ships fa/en aliases for common blocks", () => {
    const commands: PaletteCommand[] = [
      {
        id: "a",
        kind: "action",
        title: "Make a bot",
        keywords: ["new", "ساخت"],
        run: () => undefined,
      },
      {
        id: "b",
        kind: "block",
        title: "Send media",
        keywords: PALETTE_BLOCK_ALIASES.send_media ?? [],
        run: () => undefined,
      },
      {
        id: "c",
        kind: "setting",
        title: "Language",
        keywords: ["زبان"],
        run: () => undefined,
      },
    ];
    expect(searchPaletteCommands(commands, "ارسال عکس").map((item) => item.id)).toEqual(["b"]);
    expect(searchPaletteCommands(commands, "mkabt").map((item) => item.id)).toEqual(["a"]);
    expect(searchPaletteCommands(commands, "زبان").map((item) => item.id)).toEqual(["c"]);
    expect(searchPaletteCommands(commands, "zzzzzz")).toEqual([]);
  });

  it("keeps beginner strings plain in fa/en and gives every empty panel one teaching action", () => {
    const banned = [
      /\bleverage\b/i,
      /\butilize\b/i,
      /\bschema\b/i,
      /\bbackend\b/i,
      /\bwebhook\b/i,
      /\bdeploy\b/i,
    ];
    for (const dictionary of [en, fa]) {
      for (const namespace of ["home", "newProject", "palette"]) {
        const group = (dictionary as unknown as Record<string, Record<string, unknown>>)[
          namespace
        ]!;
        for (const key of ["home", "newProject", "palette"]) {
          expect((dictionary as unknown as Record<string, unknown>)[key]).toBeTruthy();
        }
        for (const value of Object.values(group)) {
          if (typeof value === "string") {
            expect(value.trim().length).toBeGreaterThan(0);
            for (const pattern of banned) expect(pattern.test(value)).toBe(false);
          } else if (value && typeof value === "object") {
            for (const nested of Object.values(value as Record<string, unknown>)) {
              if (typeof nested === "string") expect(nested.trim().length).toBeGreaterThan(0);
            }
          }
        }
      }
    }
    for (const goal of INTENT_GOALS) {
      for (const text of [goal.title, goal.description]) {
        expect(text.en.trim().length).toBeGreaterThan(0);
        expect(text.fa.trim().length).toBeGreaterThan(0);
        expect(text.en.split(/\s+/).length).toBeLessThanOrEqual(20);
      }
    }
    for (const state of EMPTY_STATES) {
      for (const copy of [state.title, state.example, state.action]) {
        expect(copy.en.trim().length).toBeGreaterThan(0);
        expect(copy.fa.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
