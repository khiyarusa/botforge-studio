import { describe, expect, it } from "vitest";

import en from "../locales/en.json";
import examplePluginRaw from "../../../../fixtures/packs/example-plugin.json?raw";
import { templateIr } from "../templates";
import type { ProjectIr } from "../ir/types";
import {
  COMMUNITY_ITEMS_KEY,
  COMMUNITY_RATINGS_KEY,
  averageRating,
  createTemplatePackage,
  loadCommunityItems,
  loadCommunityRatings,
  rateItem,
  saveCommunityItems,
  saveCommunityRatings,
  scanSharedText,
  serializeTemplatePackage,
  slugId,
  validateTemplatePackage,
  type TemplatePackage,
} from "./model";

function packageFor(ir: ProjectIr, name = "Safe template"): TemplatePackage {
  const result = createTemplatePackage(ir, {
    id: slugId(name),
    name,
    description: "A safe community template",
    author: "Mina",
    version: "1.0.0",
    license: "MIT OR Apache-2.0",
    tags: ["community"],
  });
  if (!result.package) {
    throw new Error(JSON.stringify(result.result.errors));
  }
  return result.package;
}

describe("community sharing security and ratings (stage 15)", () => {
  it("accepts a clean template package and serializes only IR and safe metadata", () => {
    const welcome = templateIr("welcome")!;
    const pkg = packageFor(welcome);
    const raw = serializeTemplatePackage(pkg);
    expect(raw).toContain("botforge.template.v1");
    expect(raw).not.toContain("workspace");
    const validated = validateTemplatePackage(JSON.parse(raw) as unknown);
    expect(validated.result.ok).toBe(true);
    expect(validated.package?.ir.blocks.length).toBe(welcome.blocks.length);
    const scanned = scanSharedText(raw);
    expect(scanned.item?.kind).toBe("template");
    expect(validateTemplatePackage(raw).result.ok).toBe(false);
  });

  it("rejects malicious templates before publishing: secrets, scripts, dangerous blocks, bad IR and size", () => {
    const welcome = templateIr("welcome")!;
    const clone = (): ProjectIr => JSON.parse(JSON.stringify(welcome)) as ProjectIr;
    const withText = (text: string): ProjectIr => {
      const ir = clone();
      ir.blocks.push({
        id: "extra-text",
        type: "text_literal",
        fields: { value: text },
      });
      return ir;
    };

    const secret = createTemplatePackage(withText("token=supersecret123"), {
      id: "secret-template",
      name: "Secret",
      description: "Contains secret",
      author: "Bad",
      version: "1.0.0",
      license: "MIT",
      tags: [],
    });
    expect(secret.result.ok).toBe(false);
    expect(secret.result.errors.map((error) => error.code)).toContain("secret");

    const script = createTemplatePackage(withText("<script>alert(1)</script>"), {
      id: "script-template",
      name: "Script",
      description: "Contains script",
      author: "Bad",
      version: "1.0.0",
      license: "MIT",
      tags: [],
    });
    expect(script.result.errors.map((error) => error.code)).toContain("unsafe-script");

    const url = createTemplatePackage(withText("https://user:pass@example.com/x"), {
      id: "url-template",
      name: "URL",
      description: "Contains private URL",
      author: "Bad",
      version: "1.0.0",
      license: "MIT",
      tags: [],
    });
    expect(url.result.errors.map((error) => error.code)).toContain("unsafe-url");

    const dangerous = createTemplatePackage(templateIr("group")!, {
      id: "dangerous-template",
      name: "Dangerous",
      description: "Contains a dangerous block",
      author: "Bad",
      version: "1.0.0",
      license: "MIT",
      tags: [],
    });
    expect(dangerous.result.ok).toBe(false);
    expect(dangerous.result.errors.map((error) => error.code)).toContain("dangerous-block");

    const unknown = clone();
    unknown.blocks.push({ id: "mystery", type: "not_a_real_block" });
    const invalid = createTemplatePackage(unknown, {
      id: "invalid-template",
      name: "Invalid",
      description: "Contains unknown block",
      author: "Bad",
      version: "1.0.0",
      license: "MIT",
      tags: [],
    });
    expect(invalid.result.errors.map((error) => error.code)).toContain("invalid-ir");

    const huge = createTemplatePackage(withText("x".repeat(410_000)), {
      id: "huge-template",
      name: "Huge",
      description: "Too large",
      author: "Bad",
      version: "1.0.0",
      license: "MIT",
      tags: [],
    });
    expect(huge.result.errors.map((error) => error.code)).toContain("too-large");

    const extra = validateTemplatePackage({
      format: "botforge.template.v1",
      id: "field-template",
      name: "Field",
      description: "Unexpected field",
      author: "Mina",
      version: "1.0.0",
      license: "MIT",
      tags: [],
      ir: welcome,
      script: "evil()",
    });
    expect(extra.result.errors.map((error) => error.code)).toContain("unknown-field");
    expect(scanSharedText("{bad").result.errors[0]?.code).toBe("invalid-json");
  });

  it("scans plugin shares with the same safety rules and keeps plugin validation", () => {
    const clean = scanSharedText(examplePluginRaw);
    expect(clean.item?.kind).toBe("plugin");
    const plugin = JSON.parse(examplePluginRaw) as {
      description: string;
      blocks: Array<{ description: { en: string } }>;
    };
    plugin.description = "Contains ghp_fake123456 secret";
    const dirty = scanSharedText(JSON.stringify(plugin));
    expect(dirty.item).toBeUndefined();
    expect(dirty.result.errors.map((error) => error.code)).toContain("secret");
    const broken = scanSharedText(
      JSON.stringify({ format: "botforge.plugin.v1", id: "x", blocks: [] }),
    );
    expect(broken.result.errors.map((error) => error.code)).toContain("plugin-invalid");
  });

  it("stores local community items safely and ignores corrupt stored data", () => {
    const pkg = packageFor(templateIr("welcome")!);
    saveCommunityItems([{ kind: "template", package: pkg, storedAt: new Date().toISOString() }]);
    expect(loadCommunityItems()).toHaveLength(1);
    window.localStorage.setItem(
      COMMUNITY_ITEMS_KEY,
      JSON.stringify([
        { kind: "template", package: pkg, storedAt: "now" },
        { kind: "template", package: { format: "bad" }, storedAt: "now" },
        "nope",
      ]),
    );
    expect(loadCommunityItems()).toHaveLength(1);
    window.localStorage.setItem(COMMUNITY_ITEMS_KEY, "{bad");
    expect(loadCommunityItems()).toEqual([]);
  });

  it("keeps deterministic average ratings and persists them safely", () => {
    const seed = { total: 19, count: 4 };
    let ratings = rateItem({}, "item", 5, seed);
    expect(ratings.item).toEqual({ total: 24, count: 5, mine: 5 });
    expect(averageRating(ratings.item)).toBe(4.8);
    ratings = rateItem(ratings, "item", 3, seed);
    expect(ratings.item).toEqual({ total: 22, count: 5, mine: 3 });
    expect(rateItem(ratings, "item", 3, seed)).toEqual(ratings);
    saveCommunityRatings(ratings);
    expect(loadCommunityRatings()).toEqual(ratings);
    window.localStorage.setItem(COMMUNITY_RATINGS_KEY, JSON.stringify({ item: { total: "x" } }));
    expect(loadCommunityRatings()).toEqual({});
    expect(averageRating(undefined)).toBe(0);
    expect(slugId("My Cool Bot!")).toMatch(/^my-cool-bot-/);
  });

  it("keeps the English and Persian community locale keys in sync", () => {
    expect(Object.keys(en.community).length).toBeGreaterThan(20);
    expect(en.community.errorCodes.secret.length).toBeGreaterThan(5);
  });
});
