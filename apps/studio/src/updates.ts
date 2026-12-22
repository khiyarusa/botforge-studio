import { APP_VERSION } from "./app-info";

export const RELEASES_API_URL =
  "https://api.github.com/repos/khiyarusa/botforge-studio/releases/latest";
export const RELEASES_LIST_API_URL =
  "https://api.github.com/repos/khiyarusa/botforge-studio/releases?per_page=10";
export const RELEASES_PAGE_URL = "https://github.com/khiyarusa/botforge-studio/releases/latest";

export interface UpdateCheckResult {
  status: "available" | "up-to-date" | "error";
  currentVersion: string;
  latestVersion?: string;
  releaseName?: string;
  notes?: string;
  releaseUrl?: string;
  downloadUrl?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseVersion(version: string): [number, number, number] {
  const core = version.trim().replace(/^v/i, "").split(/[+-]/)[0] ?? "";
  const parts = core.split(".").slice(0, 3);
  const numbers = parts.map((part) => {
    const parsed = Number.parseInt(part, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  return [numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0];
}

export function compareVersions(first: string, second: string): number {
  const a = parseVersion(first);
  const b = parseVersion(second);
  for (let index = 0; index < 3; index += 1) {
    if (a[index]! > b[index]!) {
      return 1;
    }
    if (a[index]! < b[index]!) {
      return -1;
    }
  }
  return 0;
}

export function isNewerVersion(latest: string, current: string): boolean {
  return compareVersions(latest, current) > 0;
}

export async function checkForUpdates(
  currentVersion: string = APP_VERSION,
  fetchImpl: typeof fetch | undefined = typeof fetch === "function" ? fetch : undefined,
  channel: "stable" | "beta" = "stable",
): Promise<UpdateCheckResult> {
  if (!fetchImpl) {
    return { status: "error", currentVersion };
  }
  try {
    const response = await fetchImpl(
      channel === "beta" ? RELEASES_LIST_API_URL : RELEASES_API_URL,
      { headers: { Accept: "application/vnd.github+json" } },
    );
    if (!response.ok) {
      return { status: "error", currentVersion };
    }
    const raw: unknown = await response.json();
    const data =
      channel === "beta"
        ? Array.isArray(raw)
          ? raw.find(
              (entry): entry is Record<string, unknown> =>
                isRecord(entry) && entry.draft !== true && typeof entry.tag_name === "string",
            )
          : undefined
        : raw;
    if (!isRecord(data) || typeof data.tag_name !== "string" || data.tag_name.trim().length === 0) {
      return { status: "error", currentVersion };
    }
    const latestVersion = data.tag_name.trim().replace(/^v/i, "");
    const releaseUrl =
      typeof data.html_url === "string" && data.html_url.trim().length > 0
        ? data.html_url
        : RELEASES_PAGE_URL;
    const assets = Array.isArray(data.assets) ? data.assets.filter(isRecord) : [];
    const namedAssets = assets.filter(
      (asset): asset is Record<string, unknown> & { name: string; browser_download_url: string } =>
        typeof asset.name === "string" &&
        typeof asset.browser_download_url === "string" &&
        asset.name.toLowerCase().endsWith(".exe"),
    );
    const installer =
      namedAssets.find((asset) => /setup|installer|nsis/i.test(asset.name)) ?? namedAssets[0];
    const downloadUrl = installer?.browser_download_url ?? releaseUrl;
    return {
      status: isNewerVersion(latestVersion, currentVersion) ? "available" : "up-to-date",
      currentVersion,
      latestVersion,
      releaseName: typeof data.name === "string" ? data.name : "",
      notes: typeof data.body === "string" ? data.body : "",
      releaseUrl,
      downloadUrl,
    };
  } catch {
    return { status: "error", currentVersion };
  }
}
