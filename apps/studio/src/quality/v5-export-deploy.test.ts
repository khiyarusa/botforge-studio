import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProjectIr } from "../ir/types";
import {
  buildBeginnerReadme,
  envExampleFile,
  preExportChecklist,
  withBeginnerGuide,
} from "../export/clarity";
import {
  exportBlockedBySecrets,
  maskSecret,
  scanExportFilesForSecrets,
  scanIrForSecrets,
} from "../v5/secret-scanner";
import {
  deleteBotToken,
  hasBotToken,
  loadBotToken,
  saveBotToken,
  tokenVaultAvailable,
  validateBotToken,
} from "../v5/token-vault";
import {
  backupBeforeDeploy,
  dryRunMigrationPreview,
  loadDeployBackups,
  previewSchemaUpgrade,
  rollbackToPreviousDeploy,
} from "../v5/deploy-safety";
import { buildOperateGuide, isMyBotAlive } from "../v5/operate";

function project(value: string): ProjectIr {
  return {
    irVersion: 5,
    projectId: "export-deploy",
    name: "ربات خروجی 🚀",
    blocks: [
      { id: "evt", type: "event_command", fields: { command: "/start" }, next: "send" },
      { id: "send", type: "send_message", inputs: { text: "txt" } },
      { id: "txt", type: "text_literal", fields: { value } },
    ],
  };
}

function mockTauri(invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown>) {
  Object.defineProperty(window, "__TAURI_INTERNALS__", {
    configurable: true,
    value: { invoke },
  });
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  vi.restoreAllMocks();
});

describe("stage 55 one-click export, deploy and operate", () => {
  it("blocks planted tokens and secret-like values in projects and exported files", () => {
    const planted = "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi";
    const ir = project(`my token is ${planted}`);
    const findings = scanIrForSecrets(ir);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]?.kind).toBe("telegram-token");
    expect(findings[0]?.masked).not.toContain(planted);
    expect(findings[0]?.message.en).toContain("bot token");
    expect(findings[0]?.fixIt.fa).toContain(".env");
    expect(exportBlockedBySecrets(findings, "en")).toContain("before export");
    expect(exportBlockedBySecrets(findings, "fa")).toContain("قبل از خروجی");
    expect(exportBlockedBySecrets([], "en")).toBeNull();
    expect(preExportChecklist(ir).items.find((item) => item.id === "token")?.ok).toBe(false);
    expect(scanIrForSecrets(project("سلام دنیا 🙂"))).toEqual([]);

    const fileFindings = scanExportFilesForSecrets([
      { path: "README.md", content: ["oops ghp_", "abcdefghijklmnopqrstuvwxyz123456"].join("") },
      { path: ".env.example", content: `BOT_TOKEN=${planted}` },
    ]);
    expect(fileFindings.some((item) => item.kind === "github-token")).toBe(true);
    expect(fileFindings.some((item) => item.where.includes(".env.example"))).toBe(false);
    expect(
      scanExportFilesForSecrets([
        { path: "bot.py", content: "Authorization: Bearer supersecretvalue" },
      ])[0]?.kind,
    ).toBe("auth-value");
    expect(maskSecret("12345678")).toBe("***");
    expect(maskSecret("1234567890abcdef")).toContain("…");
  });

  it("stores tokens only in the OS vault bridge and validates shape in plain words", async () => {
    const valid = "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghi";
    expect(validateBotToken("").ok).toBe(false);
    expect(validateBotToken("bad").message.fa.length).toBeGreaterThan(0);
    expect(validateBotToken(valid).ok).toBe(true);
    expect(await tokenVaultAvailable()).toBe(false);
    expect(await saveBotToken("p1", "default", valid)).toEqual({ ok: false, error: "unavailable" });
    expect(await loadBotToken("p1", "default")).toEqual({ ok: false, error: "unavailable" });

    const vault = new Map<string, string>();
    const invoke = vi.fn(async (cmd: string, args: Record<string, unknown>) => {
      const account = `${args.projectId}:${args.profileId}`;
      if (cmd === "bot_secret_available") return true;
      if (cmd === "bot_secret_save") {
        expect(args.secret).toBe(valid);
        vault.set(account, String(args.secret));
        expect(JSON.stringify(window.localStorage)).not.toContain(valid);
        return null;
      }
      if (cmd === "bot_secret_load") {
        if (!vault.has(account)) throw new Error("missing");
        return vault.get(account);
      }
      if (cmd === "bot_secret_has") return vault.has(account);
      if (cmd === "bot_secret_delete") {
        vault.delete(account);
        return null;
      }
      throw new Error(`unexpected ${cmd}`);
    });
    mockTauri(invoke);
    expect(await tokenVaultAvailable()).toBe(true);
    expect(await saveBotToken("p1", "default", "bad")).toEqual({
      ok: false,
      error: "invalid-token",
    });
    expect(await saveBotToken("p1", "default", valid)).toEqual({ ok: true });
    expect(await hasBotToken("p1", "default")).toBe(true);
    expect(await loadBotToken("p1", "default")).toEqual({ ok: true, value: valid });
    expect(window.localStorage.getItem("botforge.bot-token")).toBeNull();
    expect(await deleteBotToken("p1", "default")).toEqual({ ok: true });
    expect(await loadBotToken("p1", "default")).toEqual({ ok: false, error: "missing" });
  });

  it("backs up before deploy, keeps data in dry-run and rolls back to the previous export", () => {
    const firstFiles = [{ path: "bot.py", content: "print('v1')" }];
    const secondFiles = [{ path: "bot.py", content: "print('v2')" }];
    const ir = project("v1");
    const first = backupBeforeDeploy("p1", "python", firstFiles, ir, "2026-12-23T00:00:00.000Z");
    expect(first.store.current?.files[0]?.content).toContain("v1");
    expect(loadDeployBackups("p1").current?.id).toBe(first.backup.id);
    const second = backupBeforeDeploy("p1", "python", secondFiles, ir, "2026-12-23T01:00:00.000Z");
    expect(second.store.previous?.files[0]?.content).toContain("v1");
    expect(second.store.current?.files[0]?.content).toContain("v2");
    const rolled = rollbackToPreviousDeploy("p1");
    expect(rolled?.files[0]?.content).toContain("v1");
    expect(rollbackToPreviousDeploy("p1")).toBeNull();

    const withDb: ProjectIr = {
      ...ir,
      database: {
        engine: "sqlite",
        schemaVersion: 1,
        tables: [{ id: "t1", name: "users", columns: [{ id: "c1", name: "id", type: "text" }] }],
        relations: [],
        migrations: [],
        sampleData: { users: [{ id: "u1" }] },
      },
    };
    const withoutUsers: ProjectIr = {
      ...withDb,
      database: { ...withDb.database!, schemaVersion: 2, tables: [], sampleData: {} },
    };
    const lossy = dryRunMigrationPreview(withDb, withoutUsers);
    expect(lossy.safe).toBe(false);
    expect(lossy.changed).toBe(true);
    expect(lossy.warnings[0]?.fa).toContain("users");
    const safeDrop = dryRunMigrationPreview(
      { ...withDb, database: { ...withDb.database!, sampleData: {} } },
      withoutUsers,
    );
    expect(safeDrop.sampleRowsKept).toBe(true);
    const upgraded = previewSchemaUpgrade(withDb, [], "remove users");
    expect(upgraded.database?.schemaVersion).toBe(2);
    expect(upgraded.database?.migrations).toHaveLength(1);
  });

  it("writes copy-paste guides for all targets and a clear is-my-bot-alive report", () => {
    for (const target of ["computer", "docker", "vps"] as const) {
      for (const language of ["python", "typescript", "rust"] as const) {
        const guide = buildOperateGuide(target, language);
        expect(guide.steps.length).toBeGreaterThanOrEqual(3);
        expect(guide.title.en.length).toBeGreaterThan(0);
        expect(guide.title.fa.length).toBeGreaterThan(0);
        expect(
          guide.steps.every(
            (step) =>
              step.title.en.length > 0 && step.title.fa.length > 0 && step.command.length > 0,
          ),
        ).toBe(true);
      }
    }
    const vps = buildOperateGuide("vps", "python");
    expect(vps.steps.some((step) => step.command.includes("https://"))).toBe(true);
    expect(buildOperateGuide("computer", "python").steps.at(-1)?.command).toBe("python bot.py");
    expect(buildOperateGuide("computer", "typescript").steps.at(-1)?.command).toBe("npm start");
    expect(buildOperateGuide("computer", "rust").steps.at(-1)?.command).toBe("cargo run --release");

    expect(isMyBotAlive({ tokenOk: false })).toMatchObject({ state: "needs-fix" });
    expect(isMyBotAlive({ tokenOk: false }).fix?.fa.length).toBeGreaterThan(0);
    expect(isMyBotAlive({ tokenOk: true }).state).toBe("waiting");
    expect(isMyBotAlive({ tokenOk: true, healthOk: true }).state).toBe("alive");
    expect(isMyBotAlive({ tokenOk: true, healthOk: false }).state).toBe("needs-fix");
    expect(
      isMyBotAlive({
        tokenOk: true,
        webhookUrl: "https://a.test/tg",
        webhookExpected: "https://b.test/tg",
      }).state,
    ).toBe("needs-fix");
    expect(isMyBotAlive({ tokenOk: true, lastError: "polling stopped" }).state).toBe("needs-fix");
    expect(isMyBotAlive({ tokenOk: true, healthOk: true }).message.fa.length).toBeGreaterThan(0);
  });

  it("ships a plain fa/en beginner README and .env.example for every language", () => {
    for (const language of ["python", "typescript", "rust"]) {
      const readme = buildBeginnerReadme("ربات من", language);
      for (const phrase of [
        "Run in 3 steps",
        "How to stop",
        "Where the token goes",
        "Common problems",
        "اجرا در ۳ قدم",
        "توکن کجا می‌رود",
      ]) {
        expect(readme).toContain(phrase);
      }
      if (language === "python") expect(readme).toContain("python bot.py");
      if (language === "typescript") expect(readme).toContain("npm start");
      if (language === "rust") expect(readme).toContain("cargo run");
    }
    const files = withBeginnerGuide([{ path: "bot.py", content: "print('ok')" }], "Bot", "python");
    expect(files[0]?.path).toBe("README-BEGINNER.md");
    expect(files.some((file) => file.path === ".env.example")).toBe(false);
    expect(envExampleFile()).toEqual({
      path: ".env.example",
      content: "BOT_TOKEN=put_your_bot_token_here\n",
    });
  });
});
