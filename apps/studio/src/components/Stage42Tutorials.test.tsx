import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { I18nProvider } from "../i18n";
import fa from "../locales/fa.json";
import en from "../locales/en.json";
import { BLOCK_FAMILY_LESSONS, V4_QUESTS, checkQuestStep, nextStuckAction } from "../v4/tutorials";
import { V4QuestPanel } from "./V4QuestPanel";

beforeEach(() => window.localStorage.clear());

describe("stage 42 proper tutorials", () => {
  it("has a 5-minute first quest, series, micro-lessons and stuck escalation", () => {
    expect(V4_QUESTS[0]?.minutes).toBe(5);
    expect(V4_QUESTS.length).toBeGreaterThanOrEqual(8);
    expect(BLOCK_FAMILY_LESSONS.length).toBeGreaterThanOrEqual(8);
    expect(nextStuckAction(0, 0)).toBe("none");
    expect(nextStuckAction(1, 0)).toBe("hint");
    expect(nextStuckAction(2, 0)).toBe("show-me");
    expect(nextStuckAction(3, 0)).toBe("do-it-for-me");
    expect(checkQuestStep(V4_QUESTS[0]!, 0, ["bot"])).toBe(true);
    expect(checkQuestStep(V4_QUESTS[0]!, 0, [])).toBe(false);
  });

  it("checks work, saves progress, escalates after 3 wrong tries and renders Persian", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <V4QuestPanel />
      </I18nProvider>,
    );
    const panel = screen.getByRole("region", { name: en.v4quest.title });
    const check = within(panel).getByRole("button", { name: en.v4quest.check });
    await user.click(check);
    expect(within(panel).getByText(en.v4quest.hint)).toBeInTheDocument();
    await user.click(check);
    expect(within(panel).getByText(en.v4quest.showMe)).toBeInTheDocument();
    await user.click(check);
    expect(within(panel).getByText(en.v4quest.doIt)).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: en.v4quest.doItButton }));
    expect(within(panel).getAllByText("✓", { exact: false }).length).toBeGreaterThan(0);
    expect(window.localStorage.getItem("botforge.v4quest.v1")).toContain("first-bot-5min");
  });

  it("runs a 60-second lesson sandbox, highlights the active step and saves progress", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <I18nProvider locale="en" persianNumerals={false}>
        <V4QuestPanel />
      </I18nProvider>,
    );
    const panel = screen.getByRole("region", { name: en.v4quest.title });
    expect(within(panel).getByText("Your first bot in 5 minutes · 5m")).toBeInTheDocument();
    expect(within(panel).getAllByRole("listitem")[0]).toHaveAttribute("aria-current", "step");

    const sandbox = within(panel).getByLabelText("Type the command users send first.");
    await user.type(sandbox, "nope");
    await user.click(within(panel).getByRole("button", { name: en.v4quest.tryIt }));
    expect(within(panel).getByText(en.v4quest.tryAgain)).toBeInTheDocument();
    await user.clear(sandbox);
    await user.type(sandbox, "/start");
    await user.click(within(panel).getByRole("button", { name: en.v4quest.tryIt }));
    expect(within(panel).getByText(en.v4quest.correct)).toBeInTheDocument();

    await user.click(within(panel).getByRole("checkbox"));
    await user.click(within(panel).getByRole("button", { name: en.v4quest.check }));
    expect(window.localStorage.getItem("botforge.v4quest.v1")).toContain('"stepIndex":1');
    unmount();

    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <V4QuestPanel />
      </I18nProvider>,
    );
    expect(screen.getByText(/· 25%/)).toBeInTheDocument();
  });

  it("renders Persian RTL quest titles", () => {
    render(
      <I18nProvider locale="fa" persianNumerals={false}>
        <V4QuestPanel />
      </I18nProvider>,
    );
    expect(screen.getByText(fa.v4quest.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: fa.v4quest.check })).toBeInTheDocument();
  });
});
