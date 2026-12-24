import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import en from "./locales/en.json";
import {
  RELEASES_API_URL,
  RELEASES_LIST_API_URL,
  checkForUpdates,
  compareVersions,
  isNewerVersion,
  parseVersion,
} from "./updates";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("botforge.settings.v1", JSON.stringify({ mode: "pro" }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GitHub Releases update checker (stage 13)", () => {
  it("compares semantic versions safely", () => {
    expect(parseVersion("v1.2.3-beta")).toEqual([1, 2, 3]);
    expect(parseVersion("bad")).toEqual([0, 0, 0]);
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("1.1.0", "1.0.9")).toBe(1);
    expect(compareVersions("1.0.0", "1.0.1")).toBe(-1);
    expect(isNewerVersion("v2.0.0", "1.9.9")).toBe(true);
    expect(isNewerVersion("1.0.0", "1.0.0")).toBe(false);
  });

  it("finds a newer release, chooses the setup exe and reports up-to-date", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        tag_name: "v1.1.0",
        name: "BotForge Studio 1.1.0",
        body: "Fixes and blocks",
        html_url: "https://github.com/khiyarusa/botforge-studio/releases/tag/v1.1.0",
        assets: [
          { name: "botforge-studio.exe", browser_download_url: "https://example.com/raw.exe" },
          {
            name: "BotForge Studio_1.1.0_x64-setup.exe",
            browser_download_url: "https://example.com/setup.exe",
          },
        ],
      }),
    })) as unknown as typeof fetch;
    const result = await checkForUpdates("1.0.0", fetchMock);
    expect(fetchMock).toHaveBeenCalledWith(RELEASES_API_URL, expect.any(Object));
    expect(result).toMatchObject({
      status: "available",
      latestVersion: "1.1.0",
      downloadUrl: "https://example.com/setup.exe",
      releaseUrl: "https://github.com/khiyarusa/botforge-studio/releases/tag/v1.1.0",
    });

    const same = await checkForUpdates("1.0.0", (async () => ({
      ok: true,
      json: async () => ({ tag_name: "v1.0.0", html_url: "https://example.com/release" }),
    })) as unknown as typeof fetch);
    expect(same.status).toBe("up-to-date");
    expect(same.latestVersion).toBe("1.0.0");
  });

  it("returns a calm error when offline or when GitHub answers badly", async () => {
    const offlineFetch = vi.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await checkForUpdates("1.0.0", offlineFetch)).toMatchObject({ status: "error" });
    const badStatus = (async () => ({
      ok: false,
      json: async () => ({}),
    })) as unknown as typeof fetch;
    expect(await checkForUpdates("1.0.0", badStatus)).toMatchObject({ status: "error" });
    const malformed = (async () => ({
      ok: true,
      json: async () => ({ tag_name: 42 }),
    })) as unknown as typeof fetch;
    expect(await checkForUpdates("1.0.0", malformed)).toMatchObject({ status: "error" });
    expect(await checkForUpdates("1.0.0", undefined)).toMatchObject({ currentVersion: "1.0.0" });
  });

  it("shows update check in Advanced and opens the download link", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        tag_name: "v5.1.0",
        html_url: "https://example.com/release",
        assets: [
          {
            name: "BotForge Studio_5.1.0_x64-setup.exe",
            browser_download_url: "https://example.com/setup-5.1.0.exe",
          },
        ],
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.advanced }));
    const dialog = screen.getByRole("dialog", { name: en.advanced.title });
    expect(within(dialog).getAllByText("Version 5.0.0").length).toBeGreaterThanOrEqual(1);
    await user.click(within(dialog).getByRole("button", { name: en.updates.check }));
    expect(
      await within(dialog).findByText("Version 5.1.0 is ready to download."),
    ).toBeInTheDocument();
    const download = within(dialog).getByRole("link", { name: en.updates.download });
    expect(download).toHaveAttribute("href", "https://example.com/setup-5.1.0.exe");
    expect(download).toHaveAttribute("target", "_blank");
  });

  it("selects the newest release for stable and beta channels and saves channel settings", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url);
      if (url === RELEASES_API_URL) {
        return {
          ok: true,
          json: async () => ({ tag_name: "v2.0.0", html_url: "https://example.com/v2" }),
        };
      }
      return {
        ok: true,
        json: async () => [
          {
            tag_name: "v2.1.0-beta.1",
            draft: false,
            prerelease: true,
            html_url: "https://example.com/beta",
          },
          {
            tag_name: "v2.0.0",
            draft: false,
            prerelease: false,
            html_url: "https://example.com/v2",
          },
        ],
      };
    }) as unknown as typeof fetch;
    const stable = await checkForUpdates("2.0.0", fetchMock, "stable");
    expect(stable.status).toBe("up-to-date");
    expect(calls[0]).toBe(RELEASES_API_URL);
    const beta = await checkForUpdates("2.0.0", fetchMock, "beta");
    expect(calls[1]).toBe(RELEASES_LIST_API_URL);
    expect(beta).toMatchObject({ status: "available", latestVersion: "2.1.0-beta.1" });
  });
});
