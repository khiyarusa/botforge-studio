import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExportDialog } from "../export/ExportDialog";
import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import { templateIr } from "../templates";

afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("stage 21 export reaction", () => {
  it("announces first export only after files are saved successfully", async () => {
    const user = userEvent.setup();
    const invoke = vi.fn(async (cmd: string) => {
      if (cmd === "plugin:path|resolve_directory") return "/tmp/downloads";
      if (cmd === "generate_python_export") {
        return JSON.stringify({
          ok: true,
          files: [{ path: "bot.py", content: "print('first bot')" }],
        });
      }
      if (cmd === "write_export_files") {
        return JSON.stringify({
          ok: true,
          count: 1,
          folder: "/tmp/downloads/BotForgeExports/demo",
        });
      }
      throw new Error(`unexpected ${cmd}`);
    });
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      configurable: true,
      value: { invoke },
    });
    const firstExport = vi.fn();
    window.addEventListener("botforge:first-export", firstExport);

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
    await user.click(within(dialog).getByRole("button", { name: en.export.generate }));
    expect(await within(dialog).findByRole("button", { name: "bot.py" })).toBeInTheDocument();

    const destination = within(dialog).getByLabelText(en.export.destination);
    await user.clear(destination);
    await user.type(destination, "/tmp/downloads/BotForgeExports/demo");
    await user.click(within(dialog).getByRole("button", { name: en.export.save }));
    expect(await within(dialog).findByText(/Saved 1 files/)).toBeInTheDocument();
    expect(firstExport).toHaveBeenCalledTimes(1);
    window.removeEventListener("botforge:first-export", firstExport);
  });
});
