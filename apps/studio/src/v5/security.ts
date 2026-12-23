export interface SecurityReview {
  ok: boolean;
  checks: Array<{ id: string; ok: boolean; detail: string }>;
  warnings: string[];
}

export function auditTauriSecurity(config: unknown, capabilities: unknown): SecurityReview {
  const checks: Array<{ id: string; ok: boolean; detail: string }> = [];
  const warnings: string[] = [];
  const cfg = (config ?? {}) as {
    app?: {
      security?: {
        csp?: unknown;
        dangerousDisableAssetCspModification?: unknown;
        assetProtocol?: { enable?: boolean; scope?: unknown };
      };
    };
    bundle?: { targets?: unknown };
  };
  const csp = cfg.app?.security?.csp;
  const cspOk =
    typeof csp === "string"
      ? csp.includes("default-src 'self'") && !csp.includes("*")
      : csp !== null && typeof csp === "object";
  checks.push({
    id: "csp-enabled",
    ok: cspOk,
    detail: cspOk ? "CSP is set and does not use wildcard" : "CSP is missing or too open",
  });
  const asset = cfg.app?.security?.assetProtocol;
  checks.push({
    id: "asset-protocol-off",
    ok: !asset || asset.enable !== true,
    detail: asset?.enable === true ? "asset protocol is enabled" : "asset protocol stays off",
  });
  const caps = Array.isArray(capabilities) ? capabilities : [capabilities];
  const allPermissions = caps.flatMap((cap) => {
    const record = (cap ?? {}) as { permissions?: unknown };
    return Array.isArray(record.permissions) ? record.permissions.map(String) : [];
  });
  const dangerous = allPermissions.filter((permission) =>
    /shell:(allow-execute|allow-open|allow-spawn)|fs:allow-(write|read)-all|http:allow-fetch/.test(
      permission,
    ),
  );
  checks.push({
    id: "least-privilege-capabilities",
    ok: allPermissions.length > 0 && dangerous.length === 0,
    detail:
      dangerous.length === 0
        ? `permissions: ${allPermissions.join(", ")}`
        : `too broad: ${dangerous.join(", ")}`,
  });
  checks.push({
    id: "windows-nsis-target",
    ok: Array.isArray(cfg.bundle?.targets) && cfg.bundle.targets.includes("nsis"),
    detail: "desktop bundle targets include NSIS installer",
  });
  if (allPermissions.length > 0 && !allPermissions.includes("core:default")) {
    warnings.push("core:default not present; verify window basics");
  }
  return { ok: checks.every((check) => check.ok), checks, warnings };
}

export function reviewTauriConfigFiles(
  configRaw: string,
  capabilityRaw: Record<string, string>,
): SecurityReview {
  let config: unknown;
  try {
    config = JSON.parse(configRaw);
  } catch {
    return {
      ok: false,
      checks: [{ id: "config-json", ok: false, detail: "invalid tauri.conf.json" }],
      warnings: [],
    };
  }
  const capabilities = Object.values(capabilityRaw)
    .map((raw) => {
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  if (capabilities.length === 0) {
    return {
      ok: false,
      checks: [{ id: "capabilities", ok: false, detail: "no valid capability file" }],
      warnings: [],
    };
  }
  return auditTauriSecurity(config, capabilities);
}
