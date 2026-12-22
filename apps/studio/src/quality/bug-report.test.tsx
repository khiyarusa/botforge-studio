import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { defaultSettings } from "../settings";
import { buildBugReport, scrubSecrets } from "./bug-report";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("in-app bug report and release checklist (stage 12)", () => {
  it("builds a safe deterministic report and scrubs secrets", () => {
    const report = buildBugReport({
      note: "I clicked Export. token=supersecret123 ghp_fake123456",
      settings: defaultSettings,
      projectCount: 2,
      projectOpen: true,
      platform: "Linux",
      userAgent: "Mozilla/5.0",
    });
    expect(report).toContain("BotForge Studio bug report");
    expect(report).toContain("version: 3.0.0");
    expect(report).toContain("locale: en");
    expect(report).toContain("projects: 2");
    expect(report).toContain("projectOpen: true");
    expect(report).toContain("I clicked Export.");
    expect(report).not.toContain("supersecret123");
    expect(report).not.toContain("ghp_fake123456");
    expect(report).toContain("[redacted]");
    expect(report).toContain("No tokens, chats, project blocks or file contents are included.");
    expect(scrubSecrets("Bearer abcdefghijk sk-1234567890abcdef")).not.toContain("abcdefghijk");

    const empty = buildBugReport({ note: "   ", settings: defaultSettings });
    expect(empty).toContain("(describe the bug here)");
  });

  it("opens the bug report from Advanced, previews it, copies it and closes", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const advanced = screen.getByRole("dialog", { name: en.advanced.title });
    await user.click(within(advanced).getByRole("button", { name: en.bugReport.open }));

    const dialog = screen.getByRole("dialog", { name: en.bugReport.title });
    await user.type(within(dialog).getByLabelText(en.bugReport.noteLabel), "Search froze");
    const preview = within(dialog).getByLabelText(en.bugReport.previewLabel) as HTMLTextAreaElement;
    expect(preview.value).toContain("Search froze");
    expect(preview.value).toContain("theme: light");
    expect(preview.value).toContain("No tokens, chats, project blocks or file contents");

    await user.click(within(dialog).getByRole("button", { name: en.bugReport.copy }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Search froze"));
    expect(await within(dialog).findByText(en.bugReport.copied)).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: en.bugReport.title })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: en.advanced.title })).toBeInTheDocument();
    await user.click(within(advanced).getByRole("button", { name: en.bugReport.open }));
    const secondDialog = screen.getByRole("dialog", { name: en.bugReport.title });
    await user.click(within(secondDialog).getByRole("button", { name: en.bugReport.done }));
    expect(screen.queryByRole("dialog", { name: en.bugReport.title })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: en.advanced.title })).toBeInTheDocument();
  });
});
