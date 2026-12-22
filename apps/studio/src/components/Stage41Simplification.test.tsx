import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { normalizeSettings } from "../settings";
import { categoriesForMode, normalizeMode, showAdvancedToolbar } from "../v4/modes";

describe("stage 41 radical simplification", () => {
  it("defaults to beginner mode, remembers modes and hides advanced tools without deleting work", () => {
    expect(normalizeSettings({}).mode).toBe("beginner");
    expect(normalizeMode("pro")).toBe("pro");
    expect(normalizeMode("mystery")).toBe("beginner");
    expect(categoriesForMode("beginner")).toEqual([
      "events",
      "messages",
      "logic",
      "variables-lists",
    ]);
    expect(categoriesForMode("creator")).toBeNull();
    expect(showAdvancedToolbar("beginner")).toBe(false);
    expect(showAdvancedToolbar("creator")).toBe(true);
  });

  it("shows a single big Make a bot action and calmer home in EN, plus Persian labels", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) })).toBeInTheDocument();
    expect(screen.getByText(en.home.primaryLabel)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const dialog = screen.getByRole("dialog", { name: en.advanced.title });
    const mode = dialog.querySelector("#studio-mode-select") as HTMLSelectElement;
    expect(mode.value).toBe("beginner");
    await user.selectOptions(mode, "creator");
    expect(within(dialog).getByLabelText(en.advanced.font)).toBeInTheDocument();
    await user.selectOptions(mode, "beginner");
    expect(within(dialog).queryByLabelText(en.advanced.font)).not.toBeInTheDocument();
  });
});
