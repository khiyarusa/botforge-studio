import { describe, it } from "vitest";

import { completeEveryTutorial } from "./tutorialTestDriver";

describe("stage 22 every English tutorial completes end-to-end", () => {
  it("completes all six lessons, all quests and all 22 gallery guided tours", async () => {
    await completeEveryTutorial("en");
  }, 300_000);
});
