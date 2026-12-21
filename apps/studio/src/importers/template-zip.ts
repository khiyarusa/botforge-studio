import { inflateSync } from "fflate";

import { scanSharedText, type TemplatePackage } from "../community/model";

const MAX_ZIP_ENTRIES = 20;
const MAX_ENTRY_BYTES = 300_000;
const MAX_TOTAL_BYTES = 600_000;
const MAX_TEMPLATES = 5;

export interface TemplateZipImportResult {
  ok: boolean;
  templates: TemplatePackage[];
  warnings: string[];
  errors: string[];
}

interface CentralEntry {
  name: string;
  method: number;
  flags: number;
  compressedSize: number;
  uncompressedSize: number;
  localOffset: number;
}

function readU16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}
function readU32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function parseCentralDirectory(bytes: Uint8Array): { entries: CentralEntry[]; error?: string } {
  if (bytes.length < 22) {
    return { entries: [], error: "bad-zip" };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (
    let offset = bytes.length - 22;
    offset >= Math.max(0, bytes.length - 22 - 65535);
    offset -= 1
  ) {
    if (readU32(view, offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) {
    return { entries: [], error: "bad-zip" };
  }
  const count = readU16(view, eocd + 10);
  if (count > MAX_ZIP_ENTRIES) {
    return { entries: [], error: "too-many-files" };
  }
  const centralOffset = readU32(view, eocd + 16);
  if (centralOffset >= bytes.length) {
    return { entries: [], error: "bad-zip" };
  }
  const entries: CentralEntry[] = [];
  let offset = centralOffset;
  for (let index = 0; index < count; index += 1) {
    if (offset + 46 > bytes.length || readU32(view, offset) !== 0x02014b50) {
      return { entries: [], error: "bad-zip" };
    }
    const flags = readU16(view, offset + 8);
    const method = readU16(view, offset + 10);
    const compressedSize = readU32(view, offset + 20);
    const uncompressedSize = readU32(view, offset + 24);
    const nameLength = readU16(view, offset + 28);
    const extraLength = readU16(view, offset + 30);
    const commentLength = readU16(view, offset + 32);
    const localOffset = readU32(view, offset + 42);
    if (offset + 46 + nameLength > bytes.length) {
      return { entries: [], error: "bad-zip" };
    }
    const name = new TextDecoder().decode(bytes.slice(offset + 46, offset + 46 + nameLength));
    entries.push({ name, method, flags, compressedSize, uncompressedSize, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return { entries };
}

function safeEntryName(name: string): boolean {
  if (!name || name.length > 180 || name.includes("\u0000")) return false;
  if (name.startsWith("/") || name.startsWith("\\") || /^[A-Za-z]:/.test(name)) return false;
  return !name.split("/").some((part) => part === ".." || part === ".");
}

export function importTemplateZip(bytes: Uint8Array): TemplateZipImportResult {
  const warnings: string[] = [];
  const errors: string[] = [];
  const templates: TemplatePackage[] = [];
  if (bytes.length > 4_000_000) {
    return { ok: false, templates, warnings, errors: ["too-large"] };
  }
  const directory = parseCentralDirectory(bytes);
  if (directory.error) {
    return { ok: false, templates, warnings, errors: [directory.error] };
  }
  if (directory.entries.length === 0) {
    return { ok: false, templates, warnings, errors: ["no-templates"] };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let totalBytes = 0;
  for (const entry of directory.entries) {
    if (!safeEntryName(entry.name)) {
      errors.push("zip-path");
      continue;
    }
    if (entry.flags & 1) {
      errors.push("encrypted");
      continue;
    }
    if (entry.method !== 0 && entry.method !== 8) {
      errors.push("unsupported-method");
      continue;
    }
    if (entry.uncompressedSize > MAX_ENTRY_BYTES) {
      errors.push("too-large-entry");
      continue;
    }
    totalBytes += entry.uncompressedSize;
    if (totalBytes > MAX_TOTAL_BYTES) {
      errors.push("too-large-total");
      break;
    }
    if (!/\.json$/i.test(entry.name)) {
      warnings.push(`ignored-file:${entry.name}`);
      continue;
    }
    const local = entry.localOffset;
    if (local + 30 > bytes.length || readU32(view, local) !== 0x04034b50) {
      errors.push("bad-zip");
      continue;
    }
    const localNameLength = readU16(view, local + 26);
    const localExtraLength = readU16(view, local + 28);
    const dataStart = local + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + entry.compressedSize;
    if (dataEnd > bytes.length) {
      errors.push("bad-zip");
      continue;
    }
    const compressed = bytes.slice(dataStart, dataEnd);
    let data: Uint8Array;
    try {
      data = entry.method === 0 ? compressed : inflateSync(compressed);
    } catch {
      errors.push("bad-zip");
      continue;
    }
    if (data.length > MAX_ENTRY_BYTES) {
      errors.push("too-large-entry");
      continue;
    }
    const text = new TextDecoder().decode(data);
    const scan = scanSharedText(text);
    if (!scan.result.ok) {
      for (const scanError of scan.result.errors) {
        errors.push(`scan:${scanError.code}`);
      }
      continue;
    }
    if (scan.item?.kind !== "template") {
      errors.push("not-a-template");
      continue;
    }
    if (templates.length >= MAX_TEMPLATES) {
      warnings.push("extra-templates-ignored");
      break;
    }
    templates.push(scan.item.package);
  }
  if (errors.length > 0) {
    return { ok: false, templates: [], warnings, errors: [...new Set(errors)] };
  }
  if (templates.length === 0) {
    return { ok: false, templates: [], warnings, errors: ["no-templates"] };
  }
  return { ok: true, templates, warnings, errors: [] };
}
