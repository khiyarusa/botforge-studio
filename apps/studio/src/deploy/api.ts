import { invoke } from "@tauri-apps/api/core";

import {
  exportErrorMessage,
  isTauriRuntime,
  type ExportFile,
  type ExportLanguage,
  type ExportOptions,
} from "../export/api";
import type { ProjectIr } from "../ir/types";

export type DeployTarget = "local" | "docker" | "vps" | "paas";
export type PaasProvider = "render" | "railway" | "fly";

export interface DeployOptions {
  target: DeployTarget;
  provider: PaasProvider;
  domain: string;
  adminPort: number;
  port: number;
}

export type DeployBundleResponse = { ok: true; files: ExportFile[] } | { ok: false; error: string };

export const DEPLOY_TARGETS: readonly DeployTarget[] = ["local", "docker", "vps", "paas"];
export const PAAS_PROVIDERS: readonly PaasProvider[] = ["render", "railway", "fly"];

export function defaultDeployOptions(): DeployOptions {
  return {
    target: "local",
    provider: "render",
    domain: "",
    adminPort: 8081,
    port: 8080,
  };
}

export function isValidPort(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 65535;
}

export function isValidDomain(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && parsed.hostname.length > 0 && !parsed.username;
  } catch {
    return false;
  }
}

export function validateDeployOptions(options: DeployOptions): string[] {
  const issues: string[] = [];
  if (!isValidPort(options.port)) {
    issues.push("port");
  }
  if (!isValidPort(options.adminPort)) {
    issues.push("adminPort");
  }
  if (options.port === options.adminPort) {
    issues.push("samePort");
  }
  if (!isValidDomain(options.domain)) {
    issues.push("domain");
  }
  return issues;
}

export async function generateDeployBundle(
  language: ExportLanguage,
  ir: ProjectIr,
  options: ExportOptions,
  deploy: DeployOptions,
): Promise<DeployBundleResponse> {
  if (!isTauriRuntime()) {
    return { ok: false, error: "desktop-only" };
  }
  try {
    const raw = await invoke<string>("generate_deploy_bundle", {
      irJson: JSON.stringify(ir),
      language,
      optionsJson: JSON.stringify(options),
      deployJson: JSON.stringify(deploy),
    });
    const parsed = JSON.parse(raw) as
      { ok: true; files: ExportFile[] } | { ok: false; error: string };
    if (!parsed.ok) {
      return { ok: false, error: parsed.error ?? "invoke-failed" };
    }
    return { ok: true, files: parsed.files };
  } catch {
    return { ok: false, error: "invoke-failed" };
  }
}

export function deployErrorMessage(error: string): string {
  if (error === "unsupported-language") {
    return "unsupportedLanguage";
  }
  if (error === "invalid-deploy-options") {
    return "invalidOptions";
  }
  return exportErrorMessage(error);
}
