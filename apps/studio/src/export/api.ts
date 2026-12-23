import { invoke } from "@tauri-apps/api/core";
import { downloadDir } from "@tauri-apps/api/path";

import type { Diagnostic, ProjectIr } from "../ir/types";

export type OutputMode = "single_file" | "multi_file";
export type ExportLanguage = "python" | "typescript" | "rust";
export type FolderStructure = "package" | "flat";
export type TransportMode = "polling" | "webhook";
export type ReadmeLanguage = "en" | "fa" | "both";
export type CommentsLanguage = "en" | "fa";

export interface ExportOptions {
  outputMode: OutputMode;
  structure: FolderStructure;
  transport: TransportMode;
  docker: boolean;
  readmeLanguage: ReadmeLanguage;
  commentsLanguage: CommentsLanguage;
}

export interface ExportFile {
  path: string;
  content: string;
}

export type GenerateExportResponse =
  { ok: true; files: ExportFile[] } | { ok: false; error: string; diagnostics?: Diagnostic[] };

export type WriteExportResponse =
  { ok: true; count: number; folder: string } | { ok: false; error: string };

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function generateExport(
  language: ExportLanguage,
  ir: ProjectIr,
  options: ExportOptions,
): Promise<GenerateExportResponse> {
  if (!isTauriRuntime()) {
    return { ok: false, error: "desktop-only" };
  }

  const command =
    language === "python"
      ? "generate_python_export"
      : language === "typescript"
        ? "generate_typescript_export"
        : "generate_rust_export";

  try {
    const raw = await invoke<string>(command, {
      irJson: JSON.stringify(ir),
      optionsJson: JSON.stringify(options),
    });
    return JSON.parse(raw) as GenerateExportResponse;
  } catch {
    return { ok: false, error: "invoke-failed" };
  }
}

export async function generatePythonExport(
  ir: ProjectIr,
  options: ExportOptions,
): Promise<GenerateExportResponse> {
  return generateExport("python", ir, options);
}

export async function writeExportFiles(
  destination: string,
  files: readonly ExportFile[],
): Promise<WriteExportResponse> {
  if (!isTauriRuntime()) {
    return { ok: false, error: "desktop-only" };
  }

  try {
    const raw = await invoke<string>("write_export_files", {
      destination,
      filesJson: JSON.stringify(files),
    });
    return JSON.parse(raw) as WriteExportResponse;
  } catch {
    return { ok: false, error: "invoke-failed" };
  }
}

function projectSlug(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "botforge-bot";
}

export async function defaultExportDestination(projectName: string): Promise<string> {
  const slug = projectSlug(projectName);
  if (isTauriRuntime()) {
    try {
      const downloads = await downloadDir();
      const separator = downloads.includes("\\") && !downloads.includes("/") ? "\\" : "/";
      return `${downloads}${downloads.endsWith(separator) ? "" : separator}BotForgeExports${separator}${slug}`;
    } catch {
      // Fall back to a relative folder when the path API is unavailable.
    }
  }
  return `BotForgeExports/${slug}`;
}

export type RunExportResponse =
  | { ok: true; runtime: string; version?: string }
  | { ok: false; error: string; runtime?: string; missing?: string[] };

export async function runExportedBot(language: ExportLanguage): Promise<RunExportResponse> {
  if (!isTauriRuntime()) {
    return { ok: false, error: "desktop-only" };
  }
  try {
    const raw = await invoke<string>("run_export_runtime_check", { language });
    return JSON.parse(raw) as RunExportResponse;
  } catch {
    return { ok: false, error: "invoke-failed" };
  }
}

export function exportErrorMessage(error: string): string {
  const mapping: Record<string, string> = {
    "destination-not-empty": "destinationNotEmpty",
    "destination-not-a-folder": "destinationNotFolder",
    "empty-destination": "emptyDestination",
    "write-failed": "writeFailed",
    "destination-create-failed": "writeFailed",
    "destination-unreadable": "writeFailed",
    "empty-files": "emptyFiles",
    "invalid-files": "emptyFiles",
    "invalid-path": "invalidPath",
    "invalid-options": "invalidOptions",
    "invalid-ir": "invalidIr",
    "desktop-only": "desktopOnly",
  };
  return mapping[error] ?? "invokeFailed";
}
