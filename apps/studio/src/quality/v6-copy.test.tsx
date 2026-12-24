import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { SETTINGS_STORAGE_KEY } from "../settings";

const root = resolve(process.cwd(), "../..");
const CREATOR = "Amin · Telegram @mozrd";

function flatten(value: unknown, prefix = "", out: Map<string, string> = new Map()) {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else if (typeof value === "string") {
    out.set(prefix, value);
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]!).sort();
}

function makeRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe("stage 65 human copy and creator corner", () => {
  it("checks every locale key and placeholder pair with deterministic randomized order", () => {
    const enFlat = flatten(en);
    const faFlat = flatten(fa);
    const enKeys = [...enFlat.keys()];
    const faKeys = [...faFlat.keys()];
    expect(enKeys).toHaveLength(faKeys.length);
    expect(new Set(enKeys)).toEqual(new Set(faKeys));
    const random = makeRandom(0x6000_0065);
    const shuffled = [...enKeys];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [shuffled[index], shuffled[swap]] = [shuffled[swap]!, shuffled[index]!];
    }
    for (const key of shuffled) {
      const enText = enFlat.get(key) ?? "";
      const faText = faFlat.get(key) ?? "";
      expect(enText.length, key).toBeGreaterThan(0);
      expect(faText.length, key).toBeGreaterThan(0);
      expect(placeholders(enText), key).toEqual(placeholders(faText));
    }
    for (const flat of [enFlat, faFlat]) {
      expect(flat.get("about.creator")).toBe(CREATOR);
    }
  });

  it("runs the ban-list gate and its planted-phrase self-test", () => {
    const self = JSON.parse(
      execFileSync(process.execPath, ["scripts/audit/check_ban_list.mjs", "--self-test"], {
        cwd: root,
        encoding: "utf8",
      }),
    );
    expect(self.passed).toBe(true);
    const gate = JSON.parse(
      execFileSync(process.execPath, ["scripts/audit/check_ban_list.mjs"], {
        cwd: root,
        encoding: "utf8",
      }),
    );
    expect(gate).toMatchObject({ passed: true, hits: [] });
    for (const readme of ["README.md", "README.fa.md"]) {
      expect(readFileSync(resolve(root, readme), "utf8")).not.toContain(CREATOR);
    }
  });

  it("shows the exact creator corner once, at the end of About", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ mode: "pro" }));
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const dialog = await screen.findByRole("dialog", { name: en.advanced.title });
    const about = dialog.querySelector(".about-section") as HTMLElement;
    expect(about).not.toBeNull();
    const creator = about.querySelector(".about-creator") as HTMLElement;
    expect(creator).toHaveTextContent(CREATOR);
    expect(about.lastElementChild).toBe(creator);
    expect(screen.getAllByText(CREATOR)).toHaveLength(1);
    expect(within(dialog).getByText(en.about.body)).toBeInTheDocument();
  });
});
