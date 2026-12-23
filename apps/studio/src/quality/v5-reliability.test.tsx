import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import type { ProjectIr } from "../ir/types";
import { I18nProvider } from "../i18n";
import { AdvancedPanel } from "../components/AdvancedPanel";
import { defaultSettings } from "../settings";
import { runSimulation } from "../simulator/engine";
import { parseProjectFile } from "../project-file";
import { readFixture } from "../test-fixtures";
import {
  journalKeys,
  memoryStore,
  randomKillPoints,
  readJournaled,
  writeJournaled,
} from "../v5/journal";
import {
  checksumText,
  createVersionedSnapshot,
  exportProjectBundle,
  importProjectBundle,
  previewRestoreDiff,
  verifySnapshot,
  type SnapshotProject,
} from "../v5/backup-pro";
import { auditTauriSecurity, reviewTauriConfigFiles } from "../v5/security";
import {
  PRIVACY_SECTIONS,
  buildSupportBundlePreview,
  privacyDefaults,
  privacyPage,
} from "../v5/privacy";
import { runMockScenario } from "../v5/mock-users";

const welcome = JSON.parse(readFixture("templates/welcome.json")) as ProjectIr;

function project(blocks: ProjectIr["blocks"]): ProjectIr {
  return { irVersion: 5, projectId: "cheat", name: "Cheat bot", blocks };
}

beforeEach(() => window.localStorage.clear());

describe("stage 58 reliability, security, privacy and final bug sweep", () => {
  it("passes fault-injected autosave at every random kill point without corrupting the latest complete save", () => {
    const store = memoryStore();
    const keys = journalKeys("p-kill");
    const v1 = JSON.stringify({ version: 1, text: "سلام 🙂" });
    const v2 = JSON.stringify({ version: 2, text: "پیام تازه" });
    expect(writeJournaled(store, "p-kill", v1)).toBe(true);
    expect(store.getItem(keys.journal)).toBeNull();
    for (const crashAt of [...randomKillPoints(58, 12), 0, 1, 2, 3]) {
      const nextStore = memoryStore({ [keys.main]: v1 });
      const saved = writeJournaled(nextStore, "p-kill", v2, crashAt);
      const recovered = readJournaled(nextStore, "p-kill");
      expect(recovered).not.toBeNull();
      const parsed = JSON.parse(recovered!.raw) as { version: number };
      expect([1, 2]).toContain(parsed.version);
      if (saved) expect(parsed.version).toBe(2);
      expect(nextStore.getItem(keys.journal)).toBeNull();
    }
    const broken = memoryStore({ [keys.journal]: "{truncated", [keys.main]: v1 });
    expect(readJournaled(broken, "p-kill")?.raw).toBe(v1);
    expect(readJournaled(memoryStore({ [keys.main]: "{bad" }), "p-kill")).toBeNull();
    expect(readJournaled(memoryStore(), "missing")).toBeNull();
    const report = JSON.parse(
      readFileSync(resolve(process.cwd(), "../../docs/bench/v5-kill-test-report.json"), "utf8"),
    ) as { passed: boolean; runs: number };
    expect(report.passed).toBe(true);
    expect(report.runs).toBeGreaterThanOrEqual(10);
  });

  it("creates versioned integrity-checked snapshots, previews restore diffs and imports/exports bundles with Persian names", () => {
    const projects: SnapshotProject[] = [
      {
        id: "p1",
        name: "ربات فروشگاه 🛍️",
        sourceKind: "blank",
        sourceId: null,
        createdAt: "2026-12-23T00:00:00.000Z",
        updatedAt: "2026-12-23T00:00:00.000Z",
        document: '{"format":"botforge-project"}',
      },
      {
        id: "p2",
        name: "یادآور ⏰",
        sourceKind: "template",
        sourceId: "welcome",
        createdAt: "2026-12-23T00:00:00.000Z",
        updatedAt: "2026-12-23T00:00:00.000Z",
        document: '{"format":"botforge-project"}',
      },
    ];
    const snapshot = createVersionedSnapshot(
      3,
      "نسخه قبل تغییر 🚀",
      projects,
      "2026-12-23T01:00:00.000Z",
    );
    expect(snapshot.version).toBe(3);
    expect(verifySnapshot(snapshot)).toBe(true);
    expect(verifySnapshot({ ...snapshot, checksum: "tampered" })).toBe(false);
    expect(verifySnapshot({ ...snapshot, version: 0 })).toBe(false);
    expect(verifySnapshot(null)).toBe(false);
    expect(checksumText("abc")).not.toBe(checksumText("abd"));

    const current = [
      projects[0]!,
      { ...projects[1]!, name: "نام عوض شد" },
      { ...projects[0]!, id: "p3", name: "تازه" },
    ];
    const diff = previewRestoreDiff(current, projects);
    expect(diff.changed).toEqual(["p2"]);
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual(["p3"]);

    const bundleRaw = exportProjectBundle(projects, "2026-12-23T02:00:00.000Z");
    const imported = importProjectBundle(bundleRaw);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.bundle.projects.map((item) => item.name)).toEqual([
        "ربات فروشگاه 🛍️",
        "یادآور ⏰",
      ]);
    }
    const invalid = importProjectBundle("{broken");
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.fa.length).toBeGreaterThan(0);
    expect(importProjectBundle('{"format":"other","projects":[]}').ok).toBe(false);
    expect(importProjectBundle('{"format":"botforge.bundle.v5","projects":[]}').ok).toBe(false);
  });

  it("keeps Tauri CSP, capabilities and bundle targets locked down", () => {
    const tauriRoot = resolve(process.cwd(), "src-tauri");
    const configRaw = readFileSync(resolve(tauriRoot, "tauri.conf.json"), "utf8");
    const capabilityDir = resolve(tauriRoot, "capabilities");
    const capabilities: Record<string, string> = {};
    for (const file of readdirSync(capabilityDir).filter((name) => name.endsWith(".json"))) {
      capabilities[file] = readFileSync(resolve(capabilityDir, file), "utf8");
    }
    const review = reviewTauriConfigFiles(configRaw, capabilities);
    expect(review.ok).toBe(true);
    expect(review.checks.every((check) => check.ok)).toBe(true);
    const config = JSON.parse(configRaw) as {
      app: { security: { csp: string } };
    };
    expect(config.app.security.csp).toContain("default-src 'self'");
    expect(config.app.security.csp).toContain("https://api.telegram.org");
    expect(config.app.security.csp).not.toContain("*");

    expect(
      auditTauriSecurity({ app: { security: { csp: null } }, bundle: { targets: ["nsis"] } }, [
        { permissions: ["core:default"] },
      ]).ok,
    ).toBe(false);
    expect(
      auditTauriSecurity(
        {
          app: { security: { csp: "default-src 'self'" } },
          bundle: { targets: ["nsis"] },
        },
        [{ permissions: ["core:default", "shell:allow-execute"] }],
      ).ok,
    ).toBe(false);
    expect(
      reviewTauriConfigFiles("{bad", { "default.json": "{}" }).checks.some(
        (check) => check.id === "config-json" && !check.ok,
      ),
    ).toBe(true);
    expect(
      reviewTauriConfigFiles(
        '{"app":{"security":{"csp":"default-src \'self\'"}},"bundle":{"targets":["nsis"]}}',
        {
          "bad.json": "{broken",
        },
      ).ok,
    ).toBe(false);
  });

  it("keeps telemetry off by default, redacts support bundles and shows a clear privacy page inside settings", async () => {
    const user = userEvent.setup();
    expect(privacyDefaults().telemetry).toBe(false);
    expect(privacyDefaults().localOnly).toBe(true);
    expect(defaultSettings.crashReportsOptIn).toBe(false);
    expect(PRIVACY_SECTIONS.length).toBeGreaterThanOrEqual(4);
    expect(privacyPage("en")).toContain("no telemetry");
    expect(privacyPage("fa")).toContain("تلمتری");
    const token = ["123456789", "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi"].join(":");
    const preview = buildSupportBundlePreview({
      reportText: `my token is ${token} and ghp_${"abcdefghijklmnopqrstuvwxyz123456"}`,
      appVersion: "5.0.0",
      locale: "fa",
      mode: "beginner",
      logs: [{ code: "save", detail: `BOT_TOKEN=${token}` }],
    });
    expect(preview.redacted).not.toContain(token);
    expect(preview.redacted).not.toContain(`ghp_${"abcdefghijklmnopqrstuvwxyz123456"}`);
    expect(preview.redacted).toContain("[redacted");
    expect(preview.items.find((item) => item.name === "bot token")?.included).toBe(false);
    expect(preview.items.find((item) => item.name === "project files")?.included).toBe(false);
    expect(preview.items.filter((item) => item.included).length).toBeGreaterThanOrEqual(3);
    expect(preview.totalBytes).toBeGreaterThan(0);

    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <AdvancedPanel
          settings={{ ...defaultSettings, mode: "pro" }}
          onChange={() => undefined}
          onClose={() => undefined}
          onReset={() => undefined}
        />
      </I18nProvider>,
    );
    const summary = screen.getByText("Privacy page");
    await user.click(summary);
    expect(screen.getByText(PRIVACY_SECTIONS[0]!.title.en)).toBeInTheDocument();
    expect(screen.getByText(PRIVACY_SECTIONS[0]!.body.en)).toBeInTheDocument();
  });

  it("handles spam, flood, malformed updates and permission abuse in the final cheat sweep", () => {
    const floodBot = project([
      { id: "evt", type: "event_command", fields: { command: "/spam" }, next: "limit" },
      {
        id: "limit",
        type: "rate_limit",
        fields: { key: "flood", limit: 2, window_ms: 5000 },
        statements: { do: "reply" },
      },
      { id: "reply", type: "send_message", inputs: { text: "txt" } },
      { id: "txt", type: "text_literal", fields: { value: "pong" } },
    ]);
    let state = undefined;
    const replies: number[] = [];
    for (let index = 0; index < 5; index += 1) {
      const result = runSimulation(floodBot, { text: "/spam" }, { previousState: state });
      state = result.finalState;
      replies.push(result.newMessages.filter((message) => message.sender === "bot").length);
    }
    expect(replies).toEqual([1, 1, 0, 0, 0]);

    const adminBot = project([
      { id: "evt", type: "event_command", fields: { command: "/ban" }, next: "if" },
      { id: "if", type: "logic_if", inputs: { condition: "isadmin" }, statements: { do: "ban" } },
      { id: "isadmin", type: "user_is_admin", inputs: { user: "sender" } },
      { id: "sender", type: "user_sender" },
      { id: "ban", type: "ban_user", inputs: { user: "sender2", reason: "reason" } },
      { id: "sender2", type: "user_sender" },
      { id: "reason", type: "text_literal", fields: { value: "abuse" } },
    ]);
    const normal = runSimulation(adminBot, { text: "/ban" }, { groupMode: true, admin: false });
    expect(normal.newMessages).toEqual([]);
    const admin = runSimulation(adminBot, { text: "/ban" }, { groupMode: true, admin: true });
    expect(admin.errors).toEqual([]);
    expect(admin.newMessages.map((message) => message.text)).toEqual(["Banned Mina: abuse"]);

    for (const text of ["", "x".repeat(10000), "سلام\n\t🙂", "\u0000\u0001", "/start@bot"]) {
      expect(() => runSimulation(welcome, { text })).not.toThrow();
      expect(() =>
        runSimulation(welcome, { text, button: { text: "x", payload: text } }),
      ).not.toThrow();
    }
    const blocked = runMockScenario(welcome, [
      { personaId: 2004, kind: "message", text: "/start" },
      { personaId: 2001, kind: "message", text: "/start" },
    ]);
    expect(blocked.events[0]?.allowed).toBe(false);
    expect(blocked.events[1]?.allowed).toBe(true);

    const fixture = JSON.stringify({ irVersion: 5, projectId: "p", name: "P", blocks: [] });
    expect(() => parseProjectFile("{bad")).toThrow();
    expect(
      parseProjectFile(
        JSON.stringify({
          format: "botforge-project",
          formatVersion: 3,
          id: "x",
          name: "P",
          createdAt: "2026-12-23T00:00:00.000Z",
          updatedAt: "2026-12-23T00:00:00.000Z",
          sourceKind: "blank",
          sourceId: null,
          ir: JSON.parse(fixture),
          tests: { scenarios: [] },
          editor: { kind: "blockly", workspace: { blocks: { languageVersion: 0, blocks: [] } } },
        }),
      ).id,
    ).toBe("x");
  });
});
