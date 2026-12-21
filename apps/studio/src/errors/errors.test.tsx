import { render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { ErrorNotice } from "../components/ErrorNotice";
import { ErrorBoundary } from "./ErrorBoundary";
import { ERROR_CATALOG, getErrorEntry, localizedError, governedErrorCodes } from "./catalog";
import {
  CRASH_REPORTS_STORAGE_KEY,
  buildBugBundle,
  buildAnonymousCrashReport,
  clearCrashReports,
  loadCrashReports,
  recordAnonymousCrash,
} from "./crash-reports";
import { defaultSettings, SETTINGS_STORAGE_KEY, saveSettings } from "../settings";

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("error taxonomy and crash safety (stage 20)", () => {
  it("covers every error code path with EN/FA message, cause and fix", () => {
    const expectedCodes = [
      ...Object.keys(en.validation.codes),
      ...Object.keys(en.editor.projectErrors),
      "destination-not-empty",
      "destination-not-a-folder",
      "empty-destination",
      "write-failed",
      "destination-create-failed",
      "destination-unreadable",
      "empty-files",
      "invalid-files",
      "invalid-path",
      "invalid-options",
      "invalid-ir",
      "invoke-failed",
      "desktop-only",
      "unsupported-language",
      "invalid-deploy-options",
      "invalid-json",
      "wrong-format",
      "unsupported-version",
      "invalid-fields",
      "too-large",
      "too-many-blocks",
      "unsafe-script",
      "unsafe-url",
      "dangerous-block",
      "unknown-field",
      "plugin-invalid",
      "empty-prompt",
      "unsupported",
      "network",
      "http",
      "telegram",
      "token-shape",
      "url",
      "unhealthy",
      "empty",
      "updates-network",
      "render-crash",
      "storage-full",
      "autosave-recovery",
    ];
    for (const code of expectedCodes) {
      const entry = getErrorEntry(code);
      expect(entry.code, code).toBe(code);
      for (const field of ["title", "message", "cause", "fix"] as const) {
        expect(entry[field].en.trim().length, `${code}.${field}.en`).toBeGreaterThan(3);
        expect(entry[field].fa.trim().length, `${code}.${field}.fa`).toBeGreaterThan(3);
        expect(entry[field].fa, `${code}.${field}.fa`).toMatch(/[\u0600-\u06FF]/);
      }
    }
    expect(governedErrorCodes().length).toBeGreaterThan(60);
    expect(localizedError("ir.missing_event", "en").message).toContain("start block");
    expect(localizedError("ir.missing_event", "fa").fix).toMatch(/[\u0600-\u06FF]/);
    // Catalog must not fall back to raw stack traces.
    for (const item of Object.values(ERROR_CATALOG)) {
      expect(JSON.stringify(item)).not.toMatch(/\bat .+:\d+:\d+/);
    }
  });

  it("renders ErrorNotice in English and Persian with a one-click fix", () => {
    const action = vi.fn();
    const { rerender } = render(
      <I18nProvider locale="en" persianNumerals={false}>
        <ErrorNotice code="invalid-json" onAction={action} onDismiss={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByText(en.editor.projectErrors["invalid-json"])).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: en.editor.dismiss }));
    fireEvent.click(screen.getByRole("button", { name: "Open another file" }));
    expect(action).toHaveBeenCalledWith("openFile");
    rerender(
      <I18nProvider locale="fa" persianNumerals={false}>
        <ErrorNotice code="render-crash" onAction={action} />
      </I18nProvider>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(fa.crash.recoveredTitle ? "مشکلی" : "");
    expect(screen.getByRole("alert").textContent).toContain("مشکلی");
  });

  it("ErrorBoundary catches render crashes without showing stack traces", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    function Broken(): never {
      throw new Error("boom secret " + "ghp_" + "abcdefghijklmnopqrstuvwxyz123");
    }
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong on screen");
    expect(screen.getByRole("alert").textContent).not.toContain("ghp_");
    expect(screen.getByRole("button", { name: /Reload|راه|بارگذاری/ })).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it("records anonymous crash reports only after opt-in and scrubs secrets", () => {
    const fakeToken = "ghp_" + "abcdefghijklmnopqrstuvwxyz123456";
    const fakeOpenAi = "sk-" + "abcdefghijklmnopqrstuvwxyz123456";
    const error = new Error(`network failed token ${fakeToken} for project`);
    expect(recordAnonymousCrash(error, "render-crash", "component")).toBeNull();
    expect(loadCrashReports()).toEqual([]);

    saveSettings({ ...defaultSettings, crashReportsOptIn: true });
    const recorded = recordAnonymousCrash(error, "render-crash", "component");
    expect(recorded).not.toBeNull();
    expect(recorded?.sanitizedMessage).not.toContain(fakeToken);
    expect(window.localStorage.getItem(CRASH_REPORTS_STORAGE_KEY)).not.toContain(fakeToken);
    expect(recorded?.stackHash).toMatch(/^[0-9a-f]{8}$/);
    expect(recorded?.context).toBe("component");
    const bundle = JSON.parse(buildBugBundle(`bug text ${fakeOpenAi}`)) as {
      format: string;
      bugReport: string;
      crashReports: unknown[];
    };
    expect(bundle.format).toBe("botforge.bug-bundle.v1");
    expect(bundle.bugReport).not.toContain(fakeOpenAi);
    expect(bundle.crashReports).toHaveLength(1);
    expect(JSON.stringify(bundle)).not.toContain(fakeToken);
    clearCrashReports();
    expect(loadCrashReports()).toEqual([]);
    expect(window.localStorage.getItem(SETTINGS_STORAGE_KEY)).toContain("crashReportsOptIn");
  });

  it("builds anonymous reports without project content fields", () => {
    const report = buildAnonymousCrashReport(
      new TypeError("bad input"),
      "storage-full",
      "autosave",
    );
    expect(Object.keys(report)).not.toEqual(
      expect.arrayContaining(["blocks", "project", "token", "note"]),
    );
    expect(report.code).toBe("storage-full");
    expect(report.context).toBe("autosave");
  });
});
