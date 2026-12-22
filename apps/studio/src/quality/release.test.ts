import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { APP_VERSION } from "../app-info";
import { PROJECT_FILE_VERSION, parseProjectFile } from "../project-file";
import { readFixture } from "../test-fixtures";

function repoFile(relativePath: string): string {
  const candidates = [
    resolve(process.cwd(), "../..", relativePath),
    resolve(process.cwd(), relativePath),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error(`Missing repository file: ${relativePath}`);
  }
  return readFileSync(found, "utf8");
}

describe("Windows 3.0 release packaging (stage 39)", () => {
  it("keeps app, Tauri, package and Cargo versions aligned at 3.0.0", () => {
    const rootPackage = JSON.parse(repoFile("package.json")) as { version: string };
    const studioPackage = JSON.parse(repoFile("apps/studio/package.json")) as { version: string };
    const tauri = JSON.parse(repoFile("apps/studio/src-tauri/tauri.conf.json")) as {
      version: string;
      bundle: {
        targets: string[];
        windows: {
          webviewInstallMode: { type: string; silent: boolean };
          nsis: { installMode: string; languages: string[] };
        };
      };
    };
    const cargo = repoFile("Cargo.toml");
    expect(APP_VERSION).toBe("3.0.0");
    expect(rootPackage.version).toBe("3.0.0");
    expect(studioPackage.version).toBe("3.0.0");
    expect(tauri.version).toBe("3.0.0");
    expect(cargo).toContain('version = "3.0.0"');
    expect(tauri.bundle.targets).toContain("nsis");
    expect(tauri.bundle.windows.webviewInstallMode).toEqual({
      type: "embedBootstrapper",
      silent: true,
    });
    expect(tauri.bundle.windows.nsis.installMode).toBe("currentUser");
    expect(tauri.bundle.windows.nsis.languages).toEqual(["English", "Farsi"]);
  });

  it("ships NSIS installer smoke test, release workflow and signed-checksum steps", () => {
    const windows = repoFile(".github/workflows/windows-build.yml");
    expect(windows).toContain("tauri build --bundles nsis");
    expect(windows).toContain("Smoke-test NSIS installer on a clean folder");
    expect(windows).toContain("BotForgeStudioSmoke");
    expect(windows).toContain("SHA256SUMS.txt");
    expect(windows).toContain("botforge-studio-windows-installer");
    const release = repoFile(".github/workflows/release.yml");
    expect(release).toContain('tags: ["v*"]');
    expect(release).toContain("softprops/action-gh-release@v2");
    expect(release).toContain("fail_on_unmatched_files: true");
  });

  it("provides a bilingual download page, demo animation, 1.0 history and 2.0 release assets", () => {
    const site = repoFile("site/index.html");
    expect(site).toContain("Download for Windows");
    expect(site).toContain("دانلود برای ویندوز");
    expect(site).toContain("https://github.com/khiyarusa/botforge-studio/releases/latest");
    expect(site).toContain("SmartScreen");
    expect(site).toContain("demo.svg");
    expect(site).toContain("Version 3.0");
    expect(site).toContain("release-notes-3.0.md");
    expect(repoFile("site/demo.svg")).toContain("<animate");
    expect(repoFile("site/styles.css")).toContain("--primary");
    const notes = repoFile("docs/release-notes-1.0.md");
    expect(notes).toContain("1.0");
    expect(notes).toContain("مهاجرت");
    expect(notes).toContain("WebView2");
    const notes2 = repoFile("docs/release-notes-2.0.md");
    expect(notes2).toContain("BotForge Studio 2.0");
    expect(notes2).toContain("2.0.0");
    expect(notes2).toContain("BotForge Studio ۲٫۰");
    expect(notes2).toContain("مهاجرت");
    expect(notes2).toContain("SmartScreen");
    const migration = repoFile("docs/migration-1-to-2.md");
    expect(migration).toContain("Rollback");
    expect(migration).toContain("برگشت");
    const notes3 = repoFile("docs/release-notes-3.0.md");
    expect(notes3).toContain("BotForge Studio 3.0");
    expect(notes3).toContain("3.0.0");
    expect(notes3).toContain("مهاجرت");
    const migration3 = repoFile("docs/migration-2-to-3.md");
    expect(migration3).toContain("Rollback");
    expect(migration3).toContain("برگشت");
    const checklist = repoFile("docs/launch-checklist-3.0.md");
    expect(checklist).toContain("Post-release monitoring");
    expect(checklist).toContain("v3.0.0");
    const gif = readFileSync(resolve(process.cwd(), "../..", "docs/release/demo.gif"), "latin1");
    expect(gif.slice(0, 6)).toBe("GIF89a");
    expect(repoFile(".github/workflows/release.yml")).toContain("docs/release/demo.gif");
    expect(repoFile(".github/workflows/release.yml")).toContain(
      "body_path: release-files/release-notes-3.0.md",
    );
    expect(repoFile(".github/workflows/windows-build.yml")).toContain("release_smoke.mjs");
    const guide = repoFile("docs/25-windows-install.md");
    expect(guide).toContain("Advanced → Updates");
    expect(guide).toContain("SHA256SUMS.txt");
    expect(repoFile("docs/24-release-checklist.md")).toContain("Windows build green");
  });

  it("keeps old project files on the 1.0 migration path", () => {
    expect(PROJECT_FILE_VERSION).toBe(3);
    const legacy = readFixture("project/v1-editor-only.botforge");
    const parsed = parseProjectFile(legacy);
    expect(parsed.formatVersion).toBe(3);
    expect(parsed.ir.blocks.length).toBeGreaterThan(0);
  });
});
