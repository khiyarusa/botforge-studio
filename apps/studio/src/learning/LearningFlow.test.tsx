import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import en from "../locales/en.json";
import { LEARNING_PROGRESS_STORAGE_KEY } from "./progress";

function coachSection(): HTMLElement {
  return screen.getByText(en.learning.coachTitle).closest("section") as HTMLElement;
}

async function startFirstLesson(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: new RegExp(en.cards.learnTitle) }));
  await user.click(await screen.findByRole("button", { name: en.learn.start }));
}

describe("interactive lessons and learning path (stage 11)", () => {
  it("builds and runs the first bot with the coach, then saves the badge", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.learnTitle) }));
    expect(await screen.findByText("0 of 6 lessons complete")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: en.learning.lessons.group.title }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.learn.start }));
    expect(
      screen.getAllByRole("heading", { name: en.learning.lessons["first-bot"].title }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(en.learning.coachTitle)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: en.learning.lessons["first-bot"].steps["meet-blocks"].title,
      }),
    ).toBeInTheDocument();

    const storedAfterStart = JSON.parse(
      window.localStorage.getItem(LEARNING_PROGRESS_STORAGE_KEY) ?? "{}",
    ) as { activeLessonId: string; activeStepIndex: number; activeProjectId: string };
    expect(storedAfterStart.activeLessonId).toBe("first-bot");
    expect(storedAfterStart.activeStepIndex).toBe(0);
    expect(storedAfterStart.activeProjectId).toBeTruthy();

    await user.click(within(coachSection()).getByRole("button", { name: en.learning.nextStep }));
    expect(
      screen.getByRole("heading", {
        name: en.learning.lessons["first-bot"].steps["send-hello"].title,
      }),
    ).toBeInTheDocument();
    await user.click(within(coachSection()).getByRole("button", { name: en.learning.nextStep }));
    expect(within(coachSection()).getByText("/start")).toBeInTheDocument();

    const simulator = screen
      .getByRole("heading", { name: en.simulator.title })
      .closest("section") as HTMLElement;
    await user.type(within(simulator).getByLabelText(en.simulator.inputLabel), "/start");
    await user.click(within(simulator).getByRole("button", { name: en.simulator.send }));
    await user.click(within(simulator).getByRole("button", { name: en.simulator.runAll }));
    expect(await within(simulator).findByText("Welcome! Pick an option.")).toBeInTheDocument();

    await user.click(within(coachSection()).getByRole("button", { name: en.learning.nextStep }));
    await user.click(
      within(coachSection()).getByRole("button", { name: en.learning.finishLesson }),
    );

    expect(screen.getByText("1 of 6 lessons complete")).toBeInTheDocument();
    expect(screen.getAllByText(en.learning.completed).length).toBeGreaterThan(0);
    expect(screen.getByText(en.learning.badgeEarned)).toBeInTheDocument();
    expect(screen.getByText(en.learning.nextUp)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: en.learning.lessons.group.title }),
    ).toBeInTheDocument();
    const saved = JSON.parse(
      window.localStorage.getItem(LEARNING_PROGRESS_STORAGE_KEY) ?? "{}",
    ) as { completedLessons: string[]; activeLessonId: string | null };
    expect(saved.completedLessons).toEqual(["first-bot"]);
    expect(saved.activeLessonId).toBeNull();
  });

  it("saves a paused lesson and resumes it after reopening the app", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.learnTitle) }));
    const groupCard = screen
      .getByRole("heading", { name: en.learning.lessons.group.title })
      .closest("li") as HTMLElement;
    await user.click(within(groupCard).getByRole("button", { name: en.learning.startLesson }));
    expect(screen.getByText(en.learning.coachTitle)).toBeInTheDocument();
    await user.click(within(coachSection()).getByRole("button", { name: en.learning.nextStep }));
    expect(
      screen.getByRole("heading", { name: en.learning.lessons.group.steps["guard-links"].title }),
    ).toBeInTheDocument();
    await user.click(within(coachSection()).getByRole("button", { name: en.learning.pauseLesson }));

    expect(screen.getByText(en.learning.resumeTitle)).toBeInTheDocument();
    expect(
      screen.getByText(
        en.learning.resumeText
          .replace("{{lesson}}", en.learning.lessons.group.title)
          .replace("{{step}}", "2")
          .replace("{{total}}", "3"),
      ),
    ).toBeInTheDocument();

    unmount();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.learnTitle) }));
    expect(screen.getByText(en.learning.resumeTitle)).toBeInTheDocument();
    const resumeCard = screen
      .getByText(en.learning.resumeTitle)
      .closest(".resume-card") as HTMLElement;
    await user.click(within(resumeCard).getByRole("button", { name: en.learning.continueLesson }));
    expect(
      screen.getByRole("heading", { name: en.learning.lessons.group.steps["guard-links"].title }),
    ).toBeInTheDocument();
  });

  it("opens Explain for blocks, errors and export settings", async () => {
    const user = userEvent.setup();
    render(<App />);
    await startFirstLesson(user);

    const coach = coachSection();
    await user.click(
      within(coach).getByRole("button", {
        name: en.learning.explainBlockLabel.replace("{{name}}", en.blocks.event_command.name),
      }),
    );
    let dialog = screen.getByRole("dialog", { name: en.blocks.event_command.name });
    expect(within(dialog).getByText(en.blocks.event_command.description)).toBeInTheDocument();
    expect(within(dialog).getByText(en.learning.whatItDoes)).toBeInTheDocument();
    expect(within(dialog).getByText(en.learning.commonMistake)).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText(en.learning.chooseBlock), "db_set");
    expect(within(dialog).getByText(en.blocks.db_set.description)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.learning.closeExplain }));
    expect(
      screen.queryByRole("dialog", { name: en.editor.blockLibraryTitle }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.export.button }));
    dialog = screen.getByRole("dialog", { name: en.export.title });
    expect(
      within(dialog)
        .getAllByRole("button")
        .filter((button) => (button.getAttribute("aria-label") ?? "").startsWith("Explain ")),
    ).toHaveLength(7); // destination help appears with the preview after generating files
    expect(
      within(dialog).getByRole("button", {
        name: en.learning.explainSettingLabel.replace("{{setting}}", en.export.language),
      }),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", {
        name: en.learning.explainSettingLabel.replace("{{setting}}", en.export.language),
      }),
    );
    expect(within(dialog).getByText(en.export.help.language)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.export.done }));

    await user.click(screen.getByRole("button", { name: en.app.backHome }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    const validation = screen
      .getByRole("heading", { name: en.validation.title })
      .closest("section") as HTMLElement;
    await waitFor(() =>
      expect(
        within(validation).getByRole("button", { name: en.learning.explain }),
      ).toBeInTheDocument(),
    );
    await user.click(within(validation).getByRole("button", { name: en.learning.explain }));
    expect(within(validation).getByText(en.learning.whyItHappens)).toBeInTheDocument();
    expect(within(validation).getByText(en.learning.howToFix)).toBeInTheDocument();
  });
});
