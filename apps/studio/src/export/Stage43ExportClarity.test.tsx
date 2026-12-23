import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { templateIr } from "../templates";
import {
  EXPORT_GOALS,
  buildBeginnerReadme,
  explainExportFile,
  partitionExportFiles,
  preExportChecklist,
  withBeginnerGuide,
} from "./clarity";
import { ExportDialog } from "./ExportDialog";

afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("stage 43 export clarity", () => {
  it("offers plain goals, bilingual guide and per-file explanations", () => {
    expect(EXPORT_GOALS.map((goal) => goal.id)).toEqual(["pc", "online", "developer"]);
    expect(EXPORT_GOALS[0]?.language).toBe("python");
    expect(EXPORT_GOALS[1]?.transport).toBe("webhook");
    const guide = buildBeginnerReadme("Demo", "python");
    expect(guide).toContain("Run in 3 steps");
    expect(guide).toContain("اجرا در ۳ قدم");
    expect(guide).toContain("Ctrl+C");
    expect(guide).toContain(".env");
    expect(explainExportFile("bot.py").level).toBe("beginner");
    expect(explainExportFile("Dockerfile").level).toBe("advanced");
    const parts = partitionExportFiles([{ path: "bot.py" }, { path: "Dockerfile" }]);
    expect(parts.simple.map((file) => file.path)).toEqual(["bot.py"]);
    expect(parts.advanced.map((file) => file.path)).toEqual(["Dockerfile"]);
    const withGuide = withBeginnerGuide([{ path: "bot.py", content: "x" }], "Demo", "python");
    expect(withGuide[0]?.path).toBe("README-BEGINNER.md");
  });

  it("validates pre-export checklist with plain fix hints", () => {
    const welcome = preExportChecklist(templateIr("welcome")!);
    expect(welcome.ok).toBe(true);
    const empty = preExportChecklist({
      irVersion: 5,
      projectId: "p",
      name: "Empty",
      blocks: [],
    });
    expect(empty.ok).toBe(false);
    expect(empty.items.find((item) => item.id === "events")?.ok).toBe(false);
    const withSecret = preExportChecklist({
      irVersion: 5,
      projectId: "p",
      name: "Leak",
      blocks: [
        { id: "e", type: "event_command", fields: { command: "/start" }, next: "s" },
        {
          id: "s",
          type: "send_message",
          inputs: { text: "t" },
        },
        {
          id: "t",
          type: "text_literal",
          fields: { value: "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
        },
      ],
    });
    expect(withSecret.items.find((item) => item.id === "token")?.ok).toBe(false);
  });

  it("shows wizard, checklist, explained files and one-click run in EN and FA", async () => {
    const user = userEvent.setup();
    const invoke = vi.fn(async (...args: unknown[]) => {
      const cmd = String(args[0]);
      if (cmd === "plugin:path|resolve_directory") return "/tmp/downloads";
      if (cmd === "generate_python_export") {
        return JSON.stringify({
          ok: true,
          files: [
            { path: "bot.py", content: "print('bot')" },
            { path: "Dockerfile", content: "FROM python" },
          ],
        });
      }
      if (cmd === "run_export_runtime_check") {
        return JSON.stringify({ ok: true, runtime: "python3", version: "Python 3.12" });
      }
      throw new Error(`unexpected ${cmd}`);
    });
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      configurable: true,
      value: { invoke },
    });
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <ExportDialog
          projectName="Demo"
          getIr={() => templateIr("welcome")!}
          onClose={() => undefined}
        />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: en.export.title });
    expect(within(dialog).getByText(en.export.goalTitle)).toBeInTheDocument();
    expect(within(dialog).getByText(en.export.checklistOk)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.export.generate }));
    expect(
      await within(dialog).findByRole("button", { name: "README-BEGINNER.md" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(en.export.fileGuide)).toBeInTheDocument();
    expect(
      within(dialog).getByText(en.export.advancedOptions, { selector: "summary" }),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.export.run }));
    expect(await within(dialog).findByText(/python3/)).toBeInTheDocument();
    expect(
      invoke.mock.calls.some(
        (call) =>
          call[0] === "run_export_runtime_check" &&
          (call[1] as { language?: string } | undefined)?.language === "python",
      ),
    ).toBe(true);
  });

  it("renders Persian wizard labels RTL", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <ExportDialog
          projectName="دمو"
          getIr={() => templateIr("welcome")!}
          onClose={() => undefined}
        />
      </I18nProvider>,
    );
    expect(screen.getByText(fa.export.goalTitle)).toBeInTheDocument();
    expect(screen.getByText(fa.export.checklistTitle)).toBeInTheDocument();
  });
});
