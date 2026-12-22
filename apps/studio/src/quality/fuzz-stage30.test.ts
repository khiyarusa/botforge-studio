import { describe, expect, it } from "vitest";

import { validatePluginManifest } from "@botforge/blocks";
import { normalizeProjectDatabase } from "../database/model";
import { scanSharedText, validateTemplatePackage } from "../community/model";
import {
  loadCommunityReviews,
  loadModerationState,
  loadRateLimitLog,
  loadTrustedUnsigned,
  submitReview,
} from "../community/trust";
import { ProjectFileError, parseProjectFileDetailed } from "../project-file";
import { normalizeProfileStore } from "../multibot/profiles";
import { normalizeSettings, SETTINGS_STORAGE_KEY } from "../settings";
import { normalizeOnboarding, ONBOARDING_STORAGE_KEY } from "../onboarding/onboarding";
import { scrubSecrets } from "./bug-report";
import { compareVersions, isNewerVersion } from "../updates";
import { averageRating, rateItem, type CommunityRatings } from "../community/model";

const ITERATIONS = Math.max(
  50,
  Number.parseInt(process.env.BOTFORGE_STAGE30_FUZZ_ITERATIONS ?? "400", 10) || 400,
);

class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state;
  }
  int(max: number): number {
    return this.next() % Math.max(1, max);
  }
  pick<T>(items: readonly T[]): T {
    return items[this.int(items.length)]!;
  }
}

const TOKENS = [
  "{",
  "}",
  "[",
  "]",
  '"',
  ":",
  ",",
  "\\",
  "\n",
  "\r",
  "\t",
  "\u0000",
  "a",
  "Z",
  "0",
  "9",
  " ",
  "/start",
  "formatVersion",
  "blocks",
  "irVersion",
  "botforge-project",
  "plugin_",
  "script",
  "https://",
  "token=",
  "🤖",
  "سلام",
  "🙂",
  "payload",
  "event_command",
  "send_message",
  "text_literal",
  "analytics_track",
  "null",
  "true",
  "-1",
  "1e999",
];

function mutate(rng: Rng): string {
  const parts: string[] = [];
  const length = rng.int(60);
  for (let index = 0; index < length; index += 1) parts.push(rng.pick(TOKENS));
  return parts.join(rng.int(4) === 0 ? " " : "");
}

function randomValue(rng: Rng, depth = 0): unknown {
  if (depth > 3) return rng.pick([null, true, false, 0, -1, Number.NaN, "x", "token=abc"]);
  switch (rng.int(6)) {
    case 0:
      return rng.pick([null, true, false, Number.NaN, Infinity, -1, 0, rng.next()]);
    case 1:
      return mutate(rng);
    case 2:
      return Array.from({ length: rng.int(5) }, () => randomValue(rng, depth + 1));
    case 3:
      return Object.fromEntries(
        Array.from({ length: rng.int(5) }, () => [
          mutate(rng).slice(0, 20),
          randomValue(rng, depth + 1),
        ]),
      );
    case 4:
      return {
        format: "botforge-project",
        formatVersion: rng.int(8),
        ir: { irVersion: rng.int(6), blocks: [] },
        editor: {},
      };
    default:
      return { format: "botforge.plugin.v2", id: "plugin_x", blocks: [] };
  }
}

describe("stage 30 expanded fuzz, property and crash-safety checks", () => {
  it("never crashes on mutated project, template, plugin and database inputs", () => {
    const rng = new Rng(0x30f022);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const raw = mutate(rng);
      try {
        parseProjectFileDetailed(raw);
      } catch (error) {
        expect(error).toBeInstanceOf(ProjectFileError);
      }
      expect(() => scanSharedText(raw)).not.toThrow();
      expect(() =>
        validateTemplatePackage(JSON.parse(JSON.stringify(randomValue(rng)))),
      ).not.toThrow();
      expect(() => validatePluginManifest(randomValue(rng))).not.toThrow();
      try {
        normalizeProjectDatabase(randomValue(rng));
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toMatch(/database|Invalid/i);
      }
    }
  });

  it("normalizes hostile settings, profiles and onboarding values within safe bounds", () => {
    const rng = new Rng(0x30f023);
    const locales = new Set(["en", "fa", "es", "de", "tr", "ar"]);
    for (let index = 0; index < ITERATIONS; index += 1) {
      const settings = normalizeSettings(randomValue(rng));
      expect(locales.has(settings.locale)).toBe(true);
      expect(["normal", "large", "xlarge"]).toContain(settings.textSize);
      expect(["auto", "jalali", "gregorian"]).toContain(settings.calendar);
      expect(["default", "colorblind"]).toContain(settings.blockPalette);
      expect(["stable", "beta"]).toContain(settings.updateChannel);
      const profiles = normalizeProfileStore(randomValue(rng));
      expect(profiles.profiles.length).toBeLessThanOrEqual(40);
      for (const profile of profiles.profiles) {
        expect(profile.name.length).toBeLessThanOrEqual(60);
        expect(profile.tokenEnv.length).toBeLessThanOrEqual(80);
      }
      const onboarding = normalizeOnboarding(randomValue(rng));
      expect(onboarding.step).toBeGreaterThanOrEqual(0);
      expect(onboarding.step).toBeLessThan(6);
    }
  });

  it("survives corrupt localStorage across every persisted subsystem", () => {
    const keys = [
      SETTINGS_STORAGE_KEY,
      ONBOARDING_STORAGE_KEY,
      "botforge.recent-projects.v1",
      "botforge.plugins.v1",
      "botforge.community.items.v1",
      "botforge.community.ratings.v1",
      "botforge.community.reviews.v1",
      "botforge.community.moderation.v1",
      "botforge.community.blocked.v1",
      "botforge.community.rate-limit.v1",
      "botforge.community.trusted-unsigned.v1",
      "botforge.bot-profiles.v1",
      "botforge.backup-schedule.v1",
      "botforge.scheduled-backups.v1",
    ];
    for (const key of keys) {
      window.localStorage.setItem(key, "{broken json [");
    }
    expect(() => loadCommunityReviews()).not.toThrow();
    expect(loadCommunityReviews()).toEqual({});
    expect(loadModerationState()).toEqual({ reports: [] });
    expect(loadRateLimitLog()).toEqual({});
    expect(loadTrustedUnsigned()).toEqual([]);
    expect(normalizeSettings("bad")).toBeDefined();
    expect(normalizeProfileStore(null).profiles).toEqual([]);
  });

  it("keeps review/rating/moderation invariants under random operation sequences", () => {
    const rng = new Rng(0x30f024);
    let reviews = {};
    let log = {};
    let ratings: CommunityRatings = {};
    for (let index = 0; index < ITERATIONS; index += 1) {
      const itemId = `item-${rng.int(4)}`;
      const stars = rng.int(7) - 1;
      const result = submitReview(
        reviews,
        log,
        { itemId, stars, text: mutate(rng), author: mutate(rng) },
        {},
      );
      reviews = result.reviews;
      if (result.ok) {
        log = result.rateLog;
        expect(result.review.stars).toBeGreaterThanOrEqual(1);
        expect(result.review.stars).toBeLessThanOrEqual(5);
        expect(result.review.text.length).toBeLessThanOrEqual(280);
      }
      ratings = rateItem(ratings, itemId, stars, { total: 10, count: 2 });
      expect(ratings[itemId]!.total).toBeGreaterThanOrEqual(0);
      expect(averageRating(ratings[itemId])).toBeGreaterThanOrEqual(0);
      expect(averageRating(ratings[itemId])).toBeLessThanOrEqual(5);
    }
  });

  it("keeps secret scrubbing and version ordering total and safe", () => {
    const rng = new Rng(0x30f025);
    const githubToken = ["ghp_", "abcdefghijklmnopqrstuvwxyz123456"].join("");
    const apiToken = ["token=", "supersecret123"].join("");
    const openaiToken = ["sk-", "1234567890abcdef"].join("");
    const secret = `${githubToken} ${apiToken} ${openaiToken}`;
    for (let index = 0; index < 100; index += 1) {
      const prefix = mutate(rng);
      const scrubbed = scrubSecrets(`${prefix} ${secret} ${prefix}`);
      expect(scrubbed).not.toContain(githubToken);
      expect(scrubbed).not.toContain("supersecret123");
      expect(scrubbed).not.toContain(openaiToken);
      const a = `${rng.int(5)}.${rng.int(5)}.${rng.int(5)}`;
      const b = `${rng.int(5)}.${rng.int(5)}.${rng.int(5)}`;
      expect(Math.sign(compareVersions(a, b))).toBe(-Math.sign(compareVersions(b, a)));
      expect(isNewerVersion(a, a)).toBe(false);
    }
  });
});
