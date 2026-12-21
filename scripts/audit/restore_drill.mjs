#!/usr/bin/env node
// Automated restore drill: decrypts a committed encrypted backup with the
// documented drill passphrase, validates every project document and prints a
// structured report. Use --generate to rebuild the fixture from a project file.
import { webcrypto } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const fixturePath = join(root, "fixtures/backup/restore-drill.backup.json");
const passphrase = "botforge-restore-drill";
const backupFormat = "botforge.backup.v1";

function b64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

async function deriveKey(salt) {
  const material = await webcrypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return webcrypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 120000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function generate() {
  const sourcePath = join(root, "fixtures/project/welcome-tests.botforge");
  const document = readFileSync(sourcePath, "utf8");
  const file = JSON.parse(document);
  const payload = {
    projects: [
      {
        id: file.id,
        name: file.name,
        createdAt: file.createdAt,
        updatedAt: file.updatedAt,
        sourceKind: file.sourceKind,
        sourceId: file.sourceId,
        document,
      },
    ],
  };
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(salt);
  const ciphertext = await webcrypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const envelope = {
    format: backupFormat,
    encrypted: true,
    exportedAt: "2026-12-21T10:00:00.000Z",
    appVersion: "1.0.0",
    kdf: "PBKDF2-SHA256",
    iterations: 120000,
    salt: b64(salt),
    iv: b64(iv),
    ciphertext: b64(new Uint8Array(ciphertext)),
  };
  mkdirSync(dirname(fixturePath), { recursive: true });
  writeFileSync(fixturePath, `${JSON.stringify(envelope, null, 2)}\n`);
  console.log(`Generated ${fixturePath}`);
}

async function drill() {
  const envelope = JSON.parse(readFileSync(fixturePath, "utf8"));
  if (envelope.format !== backupFormat || envelope.encrypted !== true) {
    throw new Error("restore drill fixture is not an encrypted backup");
  }
  const key = await deriveKey(Buffer.from(envelope.salt, "base64"));
  const plain = await webcrypto.subtle.decrypt(
    { name: "AES-GCM", iv: Buffer.from(envelope.iv, "base64") },
    key,
    Buffer.from(envelope.ciphertext, "base64"),
  );
  const payload = JSON.parse(new TextDecoder().decode(plain));
  if (!Array.isArray(payload.projects) || payload.projects.length === 0) {
    throw new Error("backup has no projects");
  }
  const restored = [];
  for (const entry of payload.projects) {
    const project = JSON.parse(entry.document);
    if (
      project.format !== "botforge-project" ||
      typeof project.id !== "string" ||
      !Array.isArray(project.ir?.blocks)
    ) {
      throw new Error(`invalid restored project ${entry.id}`);
    }
    restored.push({ id: project.id, name: project.name, blocks: project.ir.blocks.length });
  }
  // Wrong passphrase must fail closed.
  let wrongRejected = false;
  try {
    const wrongKey = await webcrypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: Buffer.from(envelope.salt, "base64"),
        iterations: 120000,
      },
      await webcrypto.subtle.importKey("raw", new TextEncoder().encode("wrong"), "PBKDF2", false, [
        "deriveKey",
      ]),
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );
    await webcrypto.subtle.decrypt(
      { name: "AES-GCM", iv: Buffer.from(envelope.iv, "base64") },
      wrongKey,
      Buffer.from(envelope.ciphertext, "base64"),
    );
  } catch {
    wrongRejected = true;
  }
  if (!wrongRejected) {
    throw new Error("wrong passphrase was not rejected");
  }
  const report = {
    ok: true,
    encrypted: true,
    kdf: envelope.kdf,
    iterations: envelope.iterations,
    restoredProjects: restored,
    wrongPassphraseRejected: wrongRejected,
  };
  console.log(JSON.stringify(report, null, 2));
}

if (process.argv.includes("--generate")) {
  await generate();
} else {
  await drill();
}
