import { webcrypto } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { createProjectFile, loadProjectDocument, saveProjectDocument } from "../project-file";
import { loadProjects, saveProjects, type ProjectSummary } from "../projects";
import {
  BACKUP_FORMAT,
  BackupError,
  collectProjectBackup,
  createBackupEnvelope,
  encryptTextEnvelope,
  isBackupDue,
  loadBackupSchedule,
  loadScheduledBackups,
  parseBackupText,
  restoreProjectBackupPayload,
  runRestoreDrill,
  runScheduledBackup,
  saveBackupSchedule,
} from "./backup";
import {
  decryptBotBackup,
  downloadBotBackup,
  encryptBotBackup,
  parseBotBackupText,
  restoreBotBackup,
} from "./bot-backup";

beforeAll(() => {
  if (!globalThis.crypto?.subtle) {
    Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
  }
});

const workspace = {
  blocks: {
    languageVersion: 0,
    blocks: [
      {
        type: "event_command",
        id: "evt-1",
        fields: { command: "/start" },
        next: {
          block: {
            type: "send_message",
            id: "send-1",
            inputs: {
              text: { block: { type: "text_literal", id: "txt-1", fields: { value: "Hi" } } },
            },
          },
        },
      },
    ],
  },
};

function seedProject(): ProjectSummary {
  const now = "2026-12-21T10:00:00.000Z";
  const summary: ProjectSummary = {
    id: "project-backup-1",
    name: "Backup bot",
    sourceKind: "blank",
    sourceId: null,
    createdAt: now,
    updatedAt: now,
  };
  const file = createProjectFile(summary, workspace, [], now);
  saveProjectDocument(file);
  saveProjects([summary]);
  return summary;
}

describe("stage 26 encrypted project and bot backups", () => {
  it("encrypts and decrypts backup envelopes and rejects wrong passphrases", async () => {
    const envelope = await encryptTextEnvelope(JSON.stringify({ hello: "world" }), "secret-pass");
    expect(envelope.format).toBe(BACKUP_FORMAT);
    expect(envelope.encrypted).toBe(true);
    expect(envelope.ciphertext).not.toContain("world");
    const parsed = await parseBackupText(JSON.stringify(envelope), "secret-pass");
    expect(parsed.payload).toEqual({ hello: "world" });
    await expect(parseBackupText(JSON.stringify(envelope), "wrong-pass")).rejects.toMatchObject({
      code: "wrong-passphrase",
    });
    await expect(parseBackupText(JSON.stringify(envelope), "")).rejects.toMatchObject({
      code: "passphrase-required",
    });
    await expect(parseBackupText("{ nope", "secret-pass")).rejects.toBeInstanceOf(BackupError);
  });

  it("backs up, encrypts, wipes and restores projects without losing data", async () => {
    seedProject();
    const payload = collectProjectBackup();
    expect(payload.projects).toHaveLength(1);
    const envelope = await createBackupEnvelope(payload, { passphrase: "pass-1234" });
    const raw = JSON.stringify(envelope);
    expect(raw).not.toContain("Backup bot");
    window.localStorage.clear();
    expect(loadProjects()).toEqual([]);
    const parsed = await parseBackupText(raw, "pass-1234");
    const restored = restoreProjectBackupPayload(parsed.payload, "replace");
    expect(restored).toEqual({ restored: 1, names: ["Backup bot"] });
    expect(loadProjects().map((project) => project.id)).toEqual(["project-backup-1"]);
    const loaded = loadProjectDocument("project-backup-1");
    expect(loaded.status).toBe("ok");
    if (loaded.status === "ok") {
      expect(loaded.file.ir.blocks).toHaveLength(3);
    }
    expect(() => restoreProjectBackupPayload({ projects: "bad" })).toThrow(BackupError);
  });

  it("handles scheduled backups, max retention and restore drill", async () => {
    seedProject();
    const schedule = { enabled: true, intervalDays: 1, lastRunAt: null };
    saveBackupSchedule(schedule);
    expect(isBackupDue(loadBackupSchedule(), Date.now())).toBe(true);
    const first = await runScheduledBackup({ now: new Date("2026-12-21T10:00:00.000Z") });
    expect(first).toMatchObject({ stored: true, encrypted: false, projects: 1 });
    expect(loadBackupSchedule().lastRunAt).toBe("2026-12-21T10:00:00.000Z");
    expect(isBackupDue(loadBackupSchedule(), Date.parse("2026-12-21T12:00:00.000Z"))).toBe(false);
    await runScheduledBackup({
      passphrase: "pass-1234",
      now: new Date("2026-12-22T10:00:00.000Z"),
    });
    await runScheduledBackup({
      passphrase: "pass-1234",
      now: new Date("2026-12-23T10:00:00.000Z"),
    });
    await runScheduledBackup({
      passphrase: "pass-1234",
      now: new Date("2026-12-24T10:00:00.000Z"),
    });
    const backups = loadScheduledBackups();
    expect(backups).toHaveLength(3);
    expect(backups[0]?.encrypted).toBe(true);
    expect(backups[2]?.createdAt).toBe("2026-12-22T10:00:00.000Z");
    const drill = await runRestoreDrill("drill-pass");
    expect(drill).toEqual({ ok: true, projects: 1, encrypted: true });
  });

  it("validates, downloads, encrypts and restores bot data through admin endpoints", async () => {
    const backup = {
      project: "Backup bot",
      variables: { score: 4 },
      tables: { "analytics:event:buy": "2" },
      users: [],
      database: null,
    };
    const raw = JSON.stringify(backup);
    expect(parseBotBackupText(raw)).toMatchObject({ variables: { score: 4 } });
    expect(() => parseBotBackupText("not json")).toThrow();
    expect(() => parseBotBackupText("{}")).toThrow();
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).endsWith("/admin/api/backup")) {
        expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer admin-token");
        return new Response(raw, { status: 200 });
      }
      expect(String(url).endsWith("/admin/api/restore")).toBe(true);
      expect(init?.method).toBe("POST");
      expect(init?.body).toBe(raw);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;
    expect(await downloadBotBackup("https://bot.example.com/", "admin-token", fetchMock)).toBe(raw);
    expect(await restoreBotBackup("https://bot.example.com", "admin-token", raw, fetchMock)).toBe(
      true,
    );
    const encrypted = await encryptBotBackup(raw, "pass-1234");
    expect(encrypted).toContain('"encrypted":true');
    expect(encrypted).not.toContain("score");
    expect(await decryptBotBackup(encrypted, "pass-1234")).toBe(raw);
    expect(await decryptBotBackup(raw, "pass-1234")).toBe(raw);
    await expect(downloadBotBackup("ftp://bad", "token")).rejects.toBeInstanceOf(BackupError);
  });
});
