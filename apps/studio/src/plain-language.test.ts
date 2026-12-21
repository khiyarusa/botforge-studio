import { describe, expect, it } from "vitest";

import en from "./locales/en.json";
import fa from "./locales/fa.json";
import ar from "./locales/community/ar.json";
import de from "./locales/community/de.json";
import es from "./locales/community/es.json";
import tr from "./locales/community/tr.json";

const banned = [
  /\butiliz(e|es|ed|ing)\b/i,
  /\butilis(e|es|ed|ing)\b/i,
  /\bleverag(e|es|ed|ing)\b/i,
  /\bfacilitat(e|es|ed|ing)\b/i,
  /\bcommenc(e|es|ed|ing)\b/i,
  /\bterminat(e|es|ed|ing)\b/i,
  /\bendeavou?r(s|ed|ing)?\b/i,
  /\bsynerg(y|ies|etic)\b/i,
  /\bparadigm(s)?\b/i,
  /\bubiquitous(ly)?\b/i,
];

function flatten(
  value: unknown,
  prefix = "",
  out = new Map<string, string>(),
): Map<string, string> {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else if (typeof value === "string") {
    out.set(prefix, value);
  }
  return out;
}

describe("stage 27 plain-language baseline", () => {
  const enFlat = flatten(en);
  const faFlat = flatten(fa);

  it("keeps EN/FA strings short enough for a 12-year-old reader", () => {
    for (const [key, text] of enFlat) {
      expect(text.trim().length, `en:${key}`).toBeGreaterThan(0);
      expect(text.split(/\s+/).length, `en:${key} too long`).toBeLessThanOrEqual(30);
      for (const pattern of banned) {
        expect(pattern.test(text), `en:${key} uses jargon ${pattern}`).toBe(false);
      }
      expect(faFlat.has(key), `fa missing ${key}`).toBe(true);
    }
    for (const [key, text] of faFlat) {
      expect(text.trim().length, `fa:${key}`).toBeGreaterThan(0);
      expect(enFlat.has(key), `fa extra ${key}`).toBe(true);
    }
  });

  it("ships community translations for core accessibility copy", () => {
    for (const dictionary of [es, de, tr, ar]) {
      expect(typeof dictionary.app.homeTitle).toBe("string");
      expect(typeof dictionary.advanced.language).toBe("string");
      expect(typeof dictionary.accessibility.title).toBe("string");
      expect(typeof dictionary.accessibility.addBlockButton).toBe("string");
    }
  });
});
