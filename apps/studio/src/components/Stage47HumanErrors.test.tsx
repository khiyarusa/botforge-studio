import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ErrorBoundary } from "../errors/ErrorBoundary";
import { I18nProvider } from "../i18n";
import type { ProjectIr } from "../ir/types";
import { validateIr } from "../ir/validate";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { AdvancedPanel } from "./AdvancedPanel";
import { defaultSettings } from "../settings";
import { ValidationPanel } from "../editor/ValidationPanel";
import { canRepairDiagnostic, inlineValidationHints, repairProjectIr } from "../v4/errors";
import {
  appendSupportLog,
  buildSupportSummary,
  clearSupportLogs,
  loadSupportLogs,
  redactSecrets,
  showLogsForMode,
} from "../v4/support";

const emptyIr: ProjectIr = { irVersion: 5, projectId: "p", name: "P", blocks: [] };

describe("stage 47 human error messages and fix-it", () => {
  it("repairs missing event, disconnected blocks, fields and secrets", () => {
    const missing = validateIr(emptyIr).diagnostics.find((d) => d.code === "ir.missing_event")!;
    expect(canRepairDiagnostic(missing)).toBe(true);
    const fixed = repairProjectIr(emptyIr, missing, "en")!;
    expect(validateIr(fixed).diagnostics.some((d) => d.code === "ir.missing_event")).toBe(false);
    expect(fixed.blocks.some((block) => block.type === "send_message")).toBe(true);

    const withOrphan: ProjectIr = {
      irVersion: 5,
      projectId: "p",
      name: "P",
      blocks: [
        { id: "evt", type: "event_command", fields: { command: "/start" } },
        { id: "loose", type: "send_message", inputs: { text: "t" } },
        { id: "t", type: "text_literal", fields: { value: "hi" } },
      ],
    };
    const orphan = validateIr(withOrphan).diagnostics.find(
      (d) => d.code === "ir.disconnected_stack" && d.blockId === "loose",
    )!;
    const connected = repairProjectIr(withOrphan, orphan, "en")!;
    expect(validateIr(connected).diagnostics.some((d) => d.code === "ir.disconnected_stack")).toBe(
      false,
    );

    const missingField: ProjectIr = {
      irVersion: 5,
      projectId: "p",
      name: "P",
      blocks: [{ id: "evt", type: "event_command", fields: {} }],
    };
    const fieldDiag = validateIr(missingField).diagnostics.find(
      (d) => d.code === "ir.field_missing",
    )!;
    const filled = repairProjectIr(missingField, fieldDiag, "fa")!;
    expect(filled.blocks[0]?.fields?.command).toBe("/start");

    const leaked: ProjectIr = {
      irVersion: 5,
      projectId: "p",
      name: "P",
      blocks: [
        { id: "evt", type: "event_command", fields: { command: "/start" }, next: "s" },
        { id: "s", type: "send_message", inputs: { text: "t" } },
        {
          id: "t",
          type: "text_literal",
          fields: { value: "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
        },
      ],
    };
    const secret = {
      code: "ir.secret_in_block",
      severity: "error" as const,
      blockId: "t",
    };
    expect(repairProjectIr(leaked, secret, "en")?.blocks[2]?.fields?.value).not.toContain(
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    );
    expect(inlineValidationHints(emptyIr)[0]?.blocking).toBe(false);
    expect(inlineValidationHints(leaked).some((hint) => hint.id === "secret")).toBe(true);
  });

  it("shows a working Fix it button and inline gentle hints in EN/FA", async () => {
    const user = userEvent.setup();
    const onApplyFix = vi.fn();
    const report = validateIr(emptyIr);
    const { rerender } = render(
      <I18nProvider locale="en" persianNumerals={false}>
        <ValidationPanel
          report={report}
          checking={false}
          ir={emptyIr}
          onFocusBlock={() => undefined}
          onApplyFix={onApplyFix}
        />
      </I18nProvider>,
    );
    expect(screen.getByText(en.validation.codes["ir.missing_event"].message)).toBeInTheDocument();
    expect(screen.getByText(/Start with a When \/start block/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.validation.fixThis }));
    expect(onApplyFix).toHaveBeenCalledTimes(1);
    expect(validateIr(onApplyFix.mock.calls[0]![0] as ProjectIr).valid).toBe(true);

    rerender(
      <I18nProvider locale="fa" persianNumerals={false}>
        <ValidationPanel
          report={report}
          checking={false}
          ir={emptyIr}
          onFocusBlock={() => undefined}
          onApplyFix={onApplyFix}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: fa.validation.fixThis })).toBeInTheDocument();
  });

  it("redacts secrets, keeps logs for Pro only and copies support summary", async () => {
    clearSupportLogs();
    appendSupportLog({
      code: "network",
      detail: "Nope 123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ sk-abcdefghijklmnop",
    });
    const logs = loadSupportLogs();
    expect(logs[0]?.detail).not.toContain("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(logs[0]?.detail).not.toContain("sk-abcdefghijklmnop");
    expect(redactSecrets("BOT_TOKEN=secret-value")).toBe("BOT_TOKEN=[redacted]");
    const summary = buildSupportSummary({
      appVersion: "4.0.0",
      locale: "en",
      mode: "beginner",
      userReport: "broken 999999:ZZZZZZZZZZZZZZZZZZZZZZZZ",
      logs,
    });
    expect(summary).toContain("BotForge Studio 4.0.0");
    expect(summary).not.toContain("ZZZZZZZZZZZZZZZZZZZZZZZZ");
    expect(showLogsForMode("beginner")).toBe(false);
    expect(showLogsForMode("pro")).toBe(true);

    const user = userEvent.setup();
    const { rerender } = render(
      <I18nProvider locale="en" persianNumerals={false}>
        <AdvancedPanel
          settings={defaultSettings}
          onChange={() => undefined}
          onClose={() => undefined}
          onReset={() => undefined}
        />
      </I18nProvider>,
    );
    expect(screen.queryByRole("button", { name: en.support.showLogs })).not.toBeInTheDocument();
    rerender(
      <I18nProvider locale="en" persianNumerals={false}>
        <AdvancedPanel
          settings={{ ...defaultSettings, mode: "pro" }}
          onChange={() => undefined}
          onClose={() => undefined}
          onReset={() => undefined}
        />
      </I18nProvider>,
    );
    const showLogs = screen.getByRole("button", { name: en.support.showLogs });
    await user.click(showLogs);
    expect(screen.getByText(/redacted-token/)).toBeInTheDocument();
  });

  it("shows a friendly crash dialog with autosave note and copy button", () => {
    const original = console.error;
    console.error = () => undefined;
    const Broken = () => {
      throw new Error("boom");
    };
    expect(() =>
      render(
        <ErrorBoundary>
          <Broken />
        </ErrorBoundary>,
      ),
    ).not.toThrow();
    console.error = original;
    expect(
      screen.getByRole("heading", { name: "Something went wrong on screen" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/autosave is safe/i).length).toBeGreaterThan(0);
    const main = screen.getByRole("main");
    expect(
      within(main).getByRole("button", { name: /Copy details for support/ }),
    ).toBeInTheDocument();
  });
});
