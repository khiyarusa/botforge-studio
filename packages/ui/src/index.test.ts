import { describe, expect, it } from "vitest";

import { STUDIO_NAME, UI_PACKAGE_VERSION } from "./index";

describe("@botforge/ui foundation", () => {
  it("exposes the studio name and package version", () => {
    expect(STUDIO_NAME).toBe("BotForge Studio");
    expect(UI_PACKAGE_VERSION).toBe("0.1.0");
  });
});
