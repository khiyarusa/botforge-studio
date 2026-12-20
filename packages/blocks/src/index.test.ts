import { describe, expect, it } from "vitest";

import { BLOCKS_PACKAGE_VERSION } from "./index";

describe("@botforge/blocks foundation", () => {
  it("exposes the package version", () => {
    expect(BLOCKS_PACKAGE_VERSION).toBe("0.1.0");
  });
});
