import { describe, it } from "vitest";

import { completeEveryTutorial } from "./tutorialTestDriver";

describe("stage 22 every Persian tutorial completes end-to-end in RTL", () => {
  it("completes all six lessons, all quests and all 22 gallery guided tours in Persian", async () => {
    await completeEveryTutorial("fa");
  }, 300_000);
});
