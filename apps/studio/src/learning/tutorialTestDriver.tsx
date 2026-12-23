import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect } from "vitest";

import { App } from "../App";
import { en, fa } from "../locales/messages";
import type { Messages } from "../i18n";
import { LESSONS, getLessonText } from "./lessons";
import { QUEST_PROGRESS_STORAGE_KEY } from "./quest-progress";
import { GALLERY_ITEMS, QUEST_DEFINITIONS, localizedText } from "./tutorial-model";

/**
 * Drives every tutorial in the real app UI: all 6 lessons, all quests and
 * every example-gallery guided tour. Used by the EN and FA acceptance tests.
 */
export async function completeEveryTutorial(locale: "en" | "fa"): Promise<void> {
  const messages = (locale === "en" ? en : fa) as unknown as Messages;
  const tutorialMessages = messages.tutorials as unknown as {
    startQuestLabel: string;
    doItForMe: string;
    nextStep: string;
    finishTour: string;
    highlightHint: string;
  };
  const user = userEvent.setup();
  render(<App />);
  if (locale === "fa") {
    await user.click(screen.getByRole("button", { name: en.app.languageSwitchLabel }));
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
  }

  await user.click(screen.getByRole("button", { name: new RegExp(messages.cards.learnTitle) }));
  await screen.findByRole("heading", { name: messages.learn.title });

  // 1) Every one of the six guided lessons, using the real Next/Finish buttons.
  for (const lesson of LESSONS) {
    const text = getLessonText(messages, lesson.id);
    const card = screen.getByRole("heading", { name: text.title }).closest("li") as HTMLElement;
    await user.click(within(card).getByRole("button"));
    await screen.findByText(messages.learning.coachTitle);
    for (let index = 0; index < lesson.steps.length; index += 1) {
      const coach = screen
        .getByText(messages.learning.coachTitle)
        .closest("section") as HTMLElement;
      const isLast = index === lesson.steps.length - 1;
      await user.click(
        within(coach).getByRole("button", {
          name: isLast ? messages.learning.finishLesson : messages.learning.nextStep,
        }),
      );
    }
    await waitFor(() => {
      const saved = JSON.parse(
        window.localStorage.getItem("botforge.learning-progress.v1") ?? "{}",
      ) as { completedLessons?: string[] };
      expect(saved.completedLessons).toContain(lesson.id);
    });
    await screen.findByRole("heading", { name: messages.learn.title });
  }

  // 2) All quests, including waiting for their real simulator/canvas action.
  for (const quest of QUEST_DEFINITIONS) {
    const title = localizedText(quest.title, locale);
    await user.click(
      await screen.findByRole("button", {
        name: tutorialMessages.startQuestLabel.replace("{{name}}", title),
      }),
    );
    await waitFor(() => expect(document.querySelector(".quest-coach")).not.toBeNull());
    for (let index = 0; index < quest.steps.length; index += 1) {
      const step = quest.steps[index]!;
      const stepTitle = localizedText(step.title, locale);
      await waitFor(() => {
        const coach = document.querySelector(".quest-coach") as HTMLElement;
        expect(within(coach).getByRole("heading", { name: stepTitle })).toBeInTheDocument();
      });
      const coach = document.querySelector(".quest-coach") as HTMLElement;
      if (step.kind === "wait") {
        await user.click(within(coach).getByRole("button", { name: tutorialMessages.doItForMe }));
        const nextStep = quest.steps[index + 1];
        if (nextStep) {
          const nextTitle = localizedText(nextStep.title, locale);
          await waitFor(() => {
            const nextCoach = document.querySelector(".quest-coach") as HTMLElement;
            expect(within(nextCoach).getByRole("heading", { name: nextTitle })).toBeInTheDocument();
          });
        }
      } else {
        const isLast = index === quest.steps.length - 1;
        await user.click(
          within(coach).getByRole("button", {
            name: isLast ? tutorialMessages.finishTour : tutorialMessages.nextStep,
          }),
        );
      }
    }
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY) ?? "{}") as {
        completedTours?: string[];
        activeTourId?: string | null;
      };
      expect(saved.completedTours).toContain(`quest:${quest.id}`);
      expect(saved.activeTourId).toBeNull();
    });
    await screen.findByRole("heading", { name: messages.learn.title });
  }

  // 3) All 22 gallery bots, each with its own guided tour.
  await user.click(screen.getByRole("button", { name: messages.app.backHome }));
  await user.click(screen.getByRole("button", { name: messages.home.moreChoices }));
  await user.click(screen.getByRole("button", { name: new RegExp(messages.cards.examplesTitle) }));
  await screen.findByRole("heading", { name: messages.examples.title });
  for (const item of GALLERY_ITEMS) {
    const title = localizedText(item.title, locale);
    const tryLabel = messages.examples.tryLabel.replace("{{name}}", title);
    await user.click((await screen.findAllByRole("button", { name: tryLabel }))[0]!);
    await waitFor(() =>
      expect(document.querySelector(".quest-coach[data-tour-kind='gallery']")).not.toBeNull(),
    );
    let coach = document.querySelector(".quest-coach") as HTMLElement;
    await user.click(within(coach).getByRole("button", { name: tutorialMessages.nextStep }));
    await waitFor(() => {
      coach = document.querySelector(".quest-coach") as HTMLElement;
      expect(
        within(coach).getByRole("button", { name: tutorialMessages.doItForMe }),
      ).toBeInTheDocument();
    });
    await user.click(within(coach).getByRole("button", { name: tutorialMessages.doItForMe }));
    await waitFor(() => {
      coach = document.querySelector(".quest-coach") as HTMLElement;
      expect(
        within(coach).getByRole("button", { name: tutorialMessages.finishTour }),
      ).toBeInTheDocument();
    });
    await user.click(within(coach).getByRole("button", { name: tutorialMessages.finishTour }));
    await screen.findByRole("heading", { name: messages.examples.title });
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY) ?? "{}") as {
        completedTours?: string[];
      };
      expect(saved.completedTours).toContain(`gallery:${item.id}`);
    });
  }

  const finalState = JSON.parse(
    window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY) ?? "{}",
  ) as { xp: number; badges: string[]; completedTours: string[] };
  expect(finalState.completedTours).toHaveLength(QUEST_DEFINITIONS.length + GALLERY_ITEMS.length);
  expect(finalState.xp).toBe(30 + 40 + 50 + GALLERY_ITEMS.length * 10);
  expect(finalState.badges).toEqual(
    expect.arrayContaining(["hello-star", "button-builder", "tiny-shopkeeper"]),
  );
  if (locale === "fa") {
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    expect(screen.getByRole("heading", { name: fa.examples.title })).toBeInTheDocument();
  }
}
