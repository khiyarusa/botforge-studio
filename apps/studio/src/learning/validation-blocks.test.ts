import { describe, expect, it } from "vitest";

import { maskText, regexMatches, sanitizeText } from "./validation-blocks";

describe("stage 24 validation helpers", () => {
  it("matches regexes safely including invalid patterns", () => {
    expect(regexMatches("12345", "^[0-9]+$")).toBe(true);
    expect(regexMatches("123a", "^[0-9]+$")).toBe(false);
    expect(regexMatches("anything", "(")).toBe(false);
    expect(regexMatches("", "^$")).toBe(true);
  });

  it("sanitizes text in every mode", () => {
    expect(sanitizeText("  hi  ", "trim")).toBe("hi");
    expect(sanitizeText("AbC", "lower")).toBe("abc");
    expect(sanitizeText("AbC", "upper")).toBe("ABC");
    expect(sanitizeText("a1 b-2", "digits")).toBe("12");
    expect(sanitizeText("a1 b-2!", "alnum")).toBe("a1b2");
    expect(sanitizeText(" <b>Hi</b> there ", "strip_html")).toBe("Hi there");
  });

  it("masks emails, phones and card numbers", () => {
    expect(maskText("mina@example.com", "email")).toBe("m***@example.com");
    expect(maskText("no-at-sign", "email")).toBe("n***");
    expect(maskText("+98 912 345 6789", "phone")).toBe("**********89");
    expect(maskText("12", "phone")).toBe("**");
    expect(maskText("", "phone")).toBe("***");
    expect(maskText("1234 5678 9012 3456", "card")).toBe("************3456");
    expect(maskText("42", "card")).toBe("*2");
    expect(maskText("", "card")).toBe("****");
  });
});
