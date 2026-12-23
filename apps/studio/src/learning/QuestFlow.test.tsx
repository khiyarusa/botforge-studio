import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as BlocklyTypes from "blockly/core";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import { Blockly } from "../editor/blockly-runtime";
import { addBlockAtViewportCenter } from "../editor/workspace-actions";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import { GALLERY_ITEMS, QUEST_DEFINITIONS, localizedText } from "./tutorial-model";
import { QUEST_PROGRESS_STORAGE_KEY } from "./quest-progress";

function questTitle(questId: string, locale: "en" | "fa"): string {
  const quest = QUEST_DEFINITIONS.find((candidate) => candidate.id === questId);
  if (!quest) throw new Error(`missing quest ${questId}`);
  return localizedText(quest.title, locale);
}

function coach(): HTMLElement {
  return document.querySelector(".quest-coach") as HTMLElement;
}

async function startQuestFromLearn(
  user: ReturnType<typeof userEvent.setup>,
  questId: string,
  locale: "en" | "fa" = "en",
) {
  const messages = locale === "en" ? en : fa;
  await user.click(screen.getByRole("button", { name: new RegExp(messages.cards.learnTitle) }));
  const title = questTitle(questId, locale);
  const label = messages.tutorials.startQuestLabel.replace("{{name}}", title);
  await user.click(await screen.findByRole("button", { name: label }));
  await waitFor(() => expect(document.querySelector(".quest-coach")).not.toBeNull());
}

async function runSimulator(user: ReturnType<typeof userEvent.setup>, text: string) {
  const simulator = document.querySelector('[data-tour="simulator"]') as HTMLElement;
  const input = within(simulator).getByLabelText(en.simulator.inputLabel);
  await user.clear(input);
  await user.type(input, text);
  await user.click(within(simulator).getByRole("button", { name: en.simulator.send }));
  await user.click(within(simulator).getByRole("button", { name: en.simulator.runAll }));
}

describe("stage 22 live quests and contextual hints", () => {
  it("waits for the real /start action, adapts to a wrong try, then grants XP and badge", async () => {
    const user = userEvent.setup();
    render(<App />);
    await startQuestFromLearn(user, "hello");

    expect(
      within(coach()).getByRole("heading", { name: questTitle("hello", "en") }),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-tour="workspace"]')).toHaveClass("tour-highlight");
    await user.click(within(coach()).getByRole("button", { name: en.tutorials.nextStep }));

    expect(
      await within(coach()).findByRole("heading", { name: "Try /start in the simulator" }),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-tour="simulator"]')).toHaveClass("tour-highlight");
    expect(within(coach()).getByText(/Waiting for you to send \/start/)).toBeInTheDocument();

    await runSimulator(user, "hello");
    await waitFor(() => {
      expect(within(coach()).getByText(/You tried “hello”/)).toBeInTheDocument();
    });
    expect(
      within(coach()).getByRole("heading", { name: "Try /start in the simulator" }),
    ).toBeInTheDocument();

    await runSimulator(user, "/start");
    expect(
      await within(coach()).findByRole("heading", { name: "Collect your Hello Star" }),
    ).toBeInTheDocument();
    expect(
      within(coach()).getByRole("button", { name: en.tutorials.finishTour }),
    ).toBeInTheDocument();

    await user.click(within(coach()).getByRole("button", { name: en.tutorials.finishTour }));
    expect((await screen.findAllByText("30 XP")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(en.tutorials.badgeEarned).length).toBeGreaterThan(0);
    expect(screen.getByText("1 of 3 quests complete")).toBeInTheDocument();
    const saved = JSON.parse(window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY) ?? "{}") as {
      xp: number;
      badges: string[];
      completedTours: string[];
    };
    expect(saved).toMatchObject({
      xp: 30,
      badges: ["hello-star"],
      completedTours: ["quest:hello"],
    });
  });

  it("adapts when the wrong block is added and completes add-button via the one-click action", async () => {
    const user = userEvent.setup();
    render(<App />);
    await startQuestFromLearn(user, "button");
    expect(document.querySelector('[data-tour="block-search"]')).toHaveClass("tour-highlight");
    await user.click(within(coach()).getByRole("button", { name: en.tutorials.nextStep }));
    expect(
      await within(coach()).findByRole("heading", { name: "Add a Send buttons block" }),
    ).toBeInTheDocument();

    const search = screen.getByRole("searchbox", { name: en.editor.searchLabel });
    await user.type(search, "send");
    await user.click(screen.getAllByRole("button", { name: /Send message/ })[0]!);
    await waitFor(() => {
      expect(within(coach()).getByText(/You added a Send message block/)).toBeInTheDocument();
    });

    await user.click(within(coach()).getByRole("button", { name: en.tutorials.doItForMe }));
    expect(
      await within(coach()).findByRole("heading", { name: "Collect your Button Builder badge" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Blocks: 2/)).toBeInTheDocument();
    await user.click(within(coach()).getByRole("button", { name: en.tutorials.finishTour }));
    expect((await screen.findAllByText("40 XP")).length).toBeGreaterThan(0);
    expect(
      JSON.parse(window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY) ?? "{}"),
    ).toMatchObject({
      xp: 40,
      badges: ["button-builder"],
    });
  });

  it("completes a Persian quest end-to-end in RTL and persists progress", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.app.languageSwitchLabel }));
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    await startQuestFromLearn(user, "shop", "fa");
    expect(
      within(coach()).getByRole("heading", { name: questTitle("shop", "fa") }),
    ).toBeInTheDocument();
    expect(within(coach()).getByText(fa.tutorials.highlightHint)).toBeInTheDocument();
    await user.click(within(coach()).getByRole("button", { name: fa.tutorials.nextStep }));
    expect(
      await within(coach()).findByRole("heading", { name: "فروشگاه را با /shop باز کن" }),
    ).toBeInTheDocument();
    const simulator = document.querySelector('[data-tour="simulator"]') as HTMLElement;
    const input = within(simulator).getByLabelText(fa.simulator.inputLabel);
    await user.type(input, "/shop");
    await user.click(within(simulator).getByRole("button", { name: fa.simulator.send }));
    await user.click(within(simulator).getByRole("button", { name: fa.simulator.runAll }));
    expect(
      await within(coach()).findByRole("heading", { name: "نشان فروشنده کوچک را بگیر" }),
    ).toBeInTheDocument();
    await user.click(within(coach()).getByRole("button", { name: fa.tutorials.finishTour }));
    expect((await screen.findAllByText("50 XP")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(fa.tutorials.badgeEarned).length).toBeGreaterThan(0);
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    expect(
      JSON.parse(window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY) ?? "{}"),
    ).toMatchObject({
      xp: 50,
      badges: ["tiny-shopkeeper"],
    });
  });

  it("offers one-click contextual fixes for incomplete flows and broken blocks", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.newTitle) }));
    await user.click(screen.getByRole("button", { name: en.newProject.create }));
    await screen.findByRole("heading", { name: en.editor.emptyTitle });

    await waitFor(() => {
      const bubble = document.querySelector(".mascot-bubble");
      expect(bubble).not.toBeNull();
      expect(bubble).toHaveTextContent(en.hints.missingEvent);
    });
    await user.click(screen.getByRole("button", { name: en.hints.addStart }));
    await waitFor(() => expect(screen.getByText("Blocks: 1")).toBeInTheDocument());
    await waitFor(() => expect(document.querySelector(".mascot-bubble")).toBeNull());

    const search = screen.getByRole("searchbox", { name: en.editor.searchLabel });
    await user.type(search, "send");
    await user.click(screen.getAllByRole("button", { name: /Send message/ })[0]!);
    await waitFor(() => expect(screen.getByText("Blocks: 2")).toBeInTheDocument());
    await waitFor(() => {
      const bubble = document.querySelector(".mascot-bubble");
      expect(bubble).toHaveTextContent(/text socket is empty/i);
      expect(bubble).toHaveTextContent("Add a text block");
    });
    await user.click(screen.getByRole("button", { name: "Add a text block" }));
    await waitFor(() => expect(screen.getByText("Blocks: 3")).toBeInTheDocument());
    await waitFor(() => expect(screen.queryByText(/socket is empty/i)).not.toBeInTheDocument());

    // A wrong connection attempt gives a one-click helper for the missing socket.
    const workspace = Blockly.common.getMainWorkspace() as BlocklyTypes.WorkspaceSvg;
    const textBlock = addBlockAtViewportCenter(workspace, "text_literal");
    const mathBlock = addBlockAtViewportCenter(workspace, "math_add");
    const wanted = mathBlock.getInput("a")?.connection;
    const offered = textBlock.outputConnection;
    if (!wanted || !offered) throw new Error("missing typed sockets");
    workspace.connectionChecker.canConnect(offered, wanted, true, 28);
    act(() => {
      workspace.fireChangeListener(new Blockly.Events.BlockDrag(textBlock, false, [textBlock]));
    });
    await screen.findByRole("alert");
    await waitFor(() => {
      const bubble = document.querySelector(".mascot-bubble");
      expect(bubble).toHaveTextContent(/Add a number block/i);
    });
    await user.click(screen.getByRole("button", { name: "Add a number block" }));
    await waitFor(() => expect(screen.getByText(/Blocks: 6/)).toBeInTheDocument());
  });

  it("opens and remixes gallery bots with a guided tour attached", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: en.home.moreChoices }));
    await user.click(screen.getByRole("button", { name: new RegExp(en.cards.examplesTitle) }));
    expect(await screen.findByRole("heading", { name: en.examples.title })).toBeInTheDocument();
    expect(screen.getAllByRole("article").length).toBeGreaterThanOrEqual(20);
    expect(screen.getByText(/22 complete bots/)).toBeInTheDocument();

    const echoCard = screen
      .getByRole("heading", { name: "Echo bot" })
      .closest("article") as HTMLElement;
    expect(within(echoCard).getByText(en.tutorials.tourIncluded)).toBeInTheDocument();
    await user.click(within(echoCard).getByRole("button", { name: "Remix Echo bot" }));
    expect(await screen.findByRole("heading", { name: "Echo bot remix" })).toBeInTheDocument();
    expect(document.querySelector('.quest-coach[data-tour-kind="gallery"]')).not.toBeNull();
    const saved = JSON.parse(window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY) ?? "{}") as {
      activeTourId: string;
      activeProjectId: string;
    };
    expect(saved.activeTourId).toBe("gallery:echo");
    expect(saved.activeProjectId).toBeTruthy();
    const projects = JSON.parse(
      window.localStorage.getItem("botforge.recent-projects.v1") ?? "[]",
    ) as Array<{ name: string; sourceKind: string; sourceId: string }>;
    expect(projects[0]).toMatchObject({
      name: "Echo bot remix",
      sourceKind: "example",
      sourceId: "echo",
    });
    expect(GALLERY_ITEMS).toHaveLength(22);
  });

  it("keeps the timed beginner quest under ten minutes in the documented walkthrough data", () => {
    const data = QUEST_DEFINITIONS.find((quest) => quest.id === "hello")!;
    expect(data.steps.filter((step) => step.kind === "wait")).toHaveLength(1);
    expect(data.xp).toBe(30);
  });
});
