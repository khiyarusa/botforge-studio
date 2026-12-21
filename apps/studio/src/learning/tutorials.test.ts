import { CORE_BLOCKS, SOCKET_TYPES } from "@botforge/blocks";
import { describe, expect, it } from "vitest";

import { runSimulation } from "../simulator/engine";
import { validateIr } from "../ir/validate";
import type { IrBlock, ProjectIr } from "../ir/types";
import { templateIr, TEMPLATE_IDS } from "../templates";
import en from "../locales/en.json";
import fa from "../locales/fa.json";
import type { Messages } from "../i18n";
import { LESSONS, getLessonText } from "./lessons";
import {
  QUEST_PROGRESS_STORAGE_KEY,
  clearActiveTourProgress,
  completeTourProgress,
  emptyQuestProgress,
  isTourCompleted,
  loadQuestProgress,
  normalizeQuestProgress,
  questLevel,
  saveQuestProgress,
  setTourStepProgress,
  startTourProgress,
  xpIntoLevel,
} from "./quest-progress";
import {
  GALLERY_ITEMS,
  GALLERY_TOUR_STEP_COUNT,
  LESSON_DEFINITIONS,
  QUEST_DEFINITIONS,
  TARGETS_FOR_TEST,
  TUTORIAL_REGISTRY,
  TUTORIAL_TARGETS,
  buildGalleryTour,
  getGalleryItem,
  getQuestDefinition,
  localizedText,
  parseTourProgressId,
  resolveTour,
  tourProgressId,
} from "./tutorial-model";
import { buildDiagnosticHint, localizedSocket } from "../errors/contextual-hints";

const blockTypes = new Set(CORE_BLOCKS.map((block) => block.type));
const templateIds = new Set<string>(TEMPLATE_IDS);

function assertBilingualText(value: { en: string; fa: string } | undefined, label: string) {
  expect(value?.en.trim().length, `${label}:en`).toBeGreaterThan(2);
  expect(value?.fa.trim().length, `${label}:fa`).toBeGreaterThan(2);
  expect(value?.fa, `${label}:fa must be Persian`).toMatch(/[\u0600-\u06FF]/);
}

function assertStepData(
  step: {
    id: string;
    kind: string;
    focusBlock?: string;
    target?: string;
    title?: { en: string; fa: string };
    body?: { en: string; fa: string };
    waitHint?: { en: string; fa: string };
    adaptHint?: { en: string; fa: string };
    action?: string;
    command?: string;
    expectText?: string;
    blockType?: string;
  },
  label: string,
) {
  expect(step.title, `${label}:title`).toBeDefined();
  expect(step.body, `${label}:body`).toBeDefined();
  assertBilingualText(step.title, `${label}.title`);
  assertBilingualText(step.body, `${label}.body`);
  if (step.kind === "wait") {
    assertBilingualText(step.waitHint, `${label}.waitHint`);
    assertBilingualText(step.adaptHint, `${label}.adaptHint`);
    expect(step.action, `${label}.action`).toMatch(/simulate_reply|add_block/);
  }
  if (step.target) {
    expect(TUTORIAL_TARGETS).toContain(step.target);
    expect(TARGETS_FOR_TEST).toContain(step.target);
  }
  if (step.focusBlock) {
    expect(blockTypes.has(step.focusBlock), `${label}:focusBlock`).toBe(true);
  }
  if (step.action === "simulate_reply") {
    expect(step.command, `${label}:command`).toBeTruthy();
  }
  if (step.action === "add_block") {
    expect(blockTypes.has(step.blockType ?? ""), `${label}:blockType`).toBe(true);
  }
}

describe("stage 22 versioned tutorial, quest and gallery data", () => {
  it("ships schema-versioned EN/FA data for all lessons, quests and 20+ gallery bots", () => {
    expect(TUTORIAL_REGISTRY.format).toBe("botforge.tutorials");
    expect(TUTORIAL_REGISTRY.schemaVersion).toBe(1);
    expect(LESSON_DEFINITIONS).toHaveLength(6);
    expect(LESSONS.map((lesson) => lesson.id)).toEqual(
      LESSON_DEFINITIONS.map((lesson) => lesson.id),
    );
    expect(QUEST_DEFINITIONS.length).toBeGreaterThanOrEqual(3);
    expect(GALLERY_ITEMS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(GALLERY_ITEMS.map((item) => item.id)).size).toBe(GALLERY_ITEMS.length);
    expect(new Set(QUEST_DEFINITIONS.map((quest) => quest.id)).size).toBe(QUEST_DEFINITIONS.length);
    expect(new Set(GALLERY_ITEMS.map((item) => item.templateId)).size).toBe(GALLERY_ITEMS.length);

    for (const lesson of LESSONS) {
      expect(templateIds.has(lesson.templateId), lesson.id).toBe(true);
      expect(lesson.steps.length).toBeGreaterThanOrEqual(3);
      for (const textSet of [en as Messages, fa as Messages]) {
        const text = getLessonText(textSet, lesson.id);
        expect(text.title.length).toBeGreaterThan(2);
        for (const step of lesson.steps) {
          expect(text.steps[step.id]?.title, `${lesson.id}:${step.id}`).toBeTruthy();
        }
      }
      for (const step of lesson.steps) {
        if (step.focusBlock) {
          expect(blockTypes.has(step.focusBlock)).toBe(true);
        }
      }
    }

    for (const locale of ["en", "fa"] as const) {
      const messages = locale === "en" ? en : fa;
      const galleryCopy = messages.tutorials.galleryTour as Record<string, string>;
      for (const quest of QUEST_DEFINITIONS) {
        expect(quest.xp).toBeGreaterThan(0);
        if (quest.templateId) expect(templateIds.has(quest.templateId)).toBe(true);
        assertBilingualText(quest.title, `${quest.id}.title`);
        assertBilingualText(quest.summary, `${quest.id}.summary`);
        assertBilingualText(quest.badge.name, `${quest.id}.badge`);
        expect(quest.steps.length).toBeGreaterThanOrEqual(2);
        quest.steps.forEach((step, index) =>
          assertStepData(step as never, `${locale}:${quest.id}:${index}`),
        );
      }
      for (const item of GALLERY_ITEMS) {
        expect(templateIds.has(item.templateId), item.id).toBe(true);
        assertBilingualText(item.title, `${item.id}.title`);
        assertBilingualText(item.description, `${item.id}.description`);
        expect(item.tour.command.length).toBeGreaterThan(0);
        expect(item.tour.expectText.length).toBeGreaterThan(0);
        const template = templateIr(item.templateId)!;
        expect(
          template.blocks.some((block) => block.type === item.tour.focusBlock),
          `${item.id}:focus block ${item.tour.focusBlock}`,
        ).toBe(true);
        const tour = buildGalleryTour(item, locale);
        expect(tour.steps).toHaveLength(GALLERY_TOUR_STEP_COUNT);
        expect(
          localizedText(tour.title ? { en: tour.title, fa: tour.title } : undefined, locale),
        ).toBeTruthy();
        for (const key of [
          "meetTitle",
          "meetBody",
          "tryTitle",
          "tryBody",
          "waitHint",
          "adaptHint",
          "finishTitle",
          "finishBody",
        ]) {
          expect(galleryCopy[key], `${locale}:galleryTour.${key}`).toBeTruthy();
        }
        assertStepData(tour.steps[0] as never, `${locale}:${item.id}:meet`);
        assertStepData(tour.steps[1] as never, `${locale}:${item.id}:try`);
        assertStepData(tour.steps[2] as never, `${locale}:${item.id}:finish`);
        const resolved = resolveTour("gallery", item.id, locale);
        expect(resolved?.kind).toBe("gallery");
        expect(resolved?.xp).toBe(10);
        expect(galleryCopy.adaptHint).toContain("{{command}}");
      }
      for (const quest of QUEST_DEFINITIONS) {
        const resolved = resolveTour("quest", quest.id, locale);
        expect(resolved?.kind).toBe("quest");
        expect(resolved?.badge?.id).toBe(quest.badge.id);
        expect(getQuestDefinition(quest.id)?.xp).toBe(quest.xp);
      }
      expect(resolveTour("quest", "missing", locale)).toBeNull();
      expect(resolveTour("gallery", "missing", locale)).toBeNull();
    }
  });

  it("every gallery bot tour and quest command really replies in the simulator", () => {
    const failures: string[] = [];
    for (const item of GALLERY_ITEMS) {
      const ir = templateIr(item.templateId);
      expect(ir, item.templateId).not.toBeNull();
      const result = runSimulation(ir!, { text: item.tour.command });
      const replies = result.finalState.messages
        .filter((message) => message.sender === "bot")
        .map((message) => message.text)
        .join("\n");
      if (
        !result.matchedEvent ||
        !replies.toLowerCase().includes(item.tour.expectText.toLowerCase())
      ) {
        failures.push(
          `${item.id}: sent ${item.tour.command}, matched=${result.matchedEvent}, replies=${replies || "(none)"}`,
        );
      }
    }
    expect(failures).toEqual([]);

    for (const quest of QUEST_DEFINITIONS) {
      for (const step of quest.steps) {
        if (step.action !== "simulate_reply") continue;
        const ir = quest.templateId ? templateIr(quest.templateId) : null;
        expect(ir, quest.id).not.toBeNull();
        const result = runSimulation(ir!, { text: step.command ?? "/start" });
        const replies = result.finalState.messages
          .filter((message) => message.sender === "bot")
          .map((message) => message.text)
          .join("\n");
        expect(result.matchedEvent, quest.id).toBe(true);
        expect(replies.toLowerCase(), quest.id).toContain((step.expectText ?? "").toLowerCase());
      }
    }
  });

  it("validates the new admin, poll and feedback templates", () => {
    for (const id of ["admin-console", "poll-maker", "feedback-box"]) {
      const ir = templateIr(id);
      expect(ir, id).not.toBeNull();
      expect(validateIr(ir!).valid, JSON.stringify(validateIr(ir!).diagnostics)).toBe(true);
      expect(GALLERY_ITEMS.some((item) => item.templateId === id)).toBe(true);
    }
    const poll = runSimulation(templateIr("poll-maker")!, { text: "[poll]" });
    expect(
      poll.finalState.messages.some((message) => message.text.includes("Thanks for voting")),
    ).toBe(true);
    const admin = runSimulation(templateIr("admin-console")!, { text: "/start" });
    expect(
      admin.finalState.messages.some((message) => message.text.includes("Admin console ready")),
    ).toBe(true);
  });
});

describe("stage 22 quest progress", () => {
  it("normalizes hostile state, clamps steps, persists and grants XP/badges once", () => {
    expect(normalizeQuestProgress(null)).toEqual(emptyQuestProgress());
    expect(
      normalizeQuestProgress({
        xp: -10,
        completedTours: ["quest:hello", "quest:hello", "nope", 7],
        badges: ["hello-star", "fake"],
        activeTourId: "quest:button",
        activeStepIndex: 99,
        activeProjectId: "p1",
      }),
    ).toEqual({
      xp: 0,
      completedTours: ["quest:hello"],
      badges: ["hello-star"],
      activeTourId: "quest:button",
      activeStepIndex: 2,
      activeProjectId: "p1",
    });
    expect(normalizeQuestProgress({ xp: 99999999 }).xp).toBe(1_000_000);

    const started = startTourProgress(emptyQuestProgress(), "quest", "hello", "p1", 0);
    expect(started.activeTourId).toBe("quest:hello");
    expect(started.activeProjectId).toBe("p1");
    expect(parseTourProgressId(started.activeTourId)).toEqual({ kind: "quest", id: "hello" });
    const stepped = setTourStepProgress(started, 99);
    expect(stepped.activeStepIndex).toBe(2);
    expect(normalizeQuestProgress({ ...started, activeTourId: "bad" }).activeTourId).toBeNull();

    const tour = resolveTour("quest", "hello", "en")!;
    const completed = completeTourProgress(stepped, tour);
    expect(completed.xp).toBe(30);
    expect(completed.badges).toEqual(["hello-star"]);
    expect(completed.completedTours).toEqual(["quest:hello"]);
    expect(completed.activeTourId).toBeNull();
    expect(isTourCompleted(completed, "quest", "hello")).toBe(true);
    expect(completeTourProgress(completed, tour).xp).toBe(30);
    expect(questLevel(30)).toBe(1);
    expect(questLevel(230)).toBe(3);
    expect(xpIntoLevel(230)).toBe(30);

    saveQuestProgress(completed);
    expect(JSON.parse(window.localStorage.getItem(QUEST_PROGRESS_STORAGE_KEY) ?? "{}").xp).toBe(30);
    expect(loadQuestProgress()).toEqual(completed);
    window.localStorage.setItem(QUEST_PROGRESS_STORAGE_KEY, "{bad");
    expect(loadQuestProgress()).toEqual(emptyQuestProgress());
    expect(clearActiveTourProgress(stepped).activeTourId).toBeNull();
    expect(
      completeTourProgress(completed, {
        id: "button",
        kind: "quest",
        xp: 40,
        badge: { id: "button-builder", icon: "template", name: { en: "B", fa: "ب" } },
      }).xp,
    ).toBe(70);
  });

  it("builds exact one-click contextual hints for broken blocks and incomplete flows", () => {
    const blank: ProjectIr = { irVersion: 1, projectId: "p", name: "P", blocks: [] };
    const blankReport = validateIr(blank);
    const startHint = buildDiagnosticHint(blankReport.diagnostics, blank, en as Messages);
    expect(startHint).toMatchObject({
      mood: "hint",
      actionLabel: en.hints.addStart,
      plan: { kind: "add_starter_event" },
    });
    expect(startHint?.message).toBe(en.hints.missingEvent);
    expect(buildDiagnosticHint(blankReport.diagnostics, blank, fa as Messages)?.message).toContain(
      "بلوک شروع",
    );

    const brokenInput: ProjectIr = {
      irVersion: 1,
      projectId: "p",
      name: "P",
      blocks: [
        { id: "evt", type: "event_command", fields: { command: "/start" }, next: "send" },
        { id: "send", type: "send_message" },
      ],
    };
    const inputReport = validateIr(brokenInput);
    const inputHint = buildDiagnosticHint(inputReport.diagnostics, brokenInput, en as Messages);
    expect(inputHint?.plan).toEqual({
      kind: "fill_missing_input",
      blockId: "send",
      input: "text",
      socket: "text",
    });
    expect(inputHint?.actionLabel).toContain(localizedSocket("text", en as Messages));

    const emptyField: ProjectIr = {
      irVersion: 1,
      projectId: "p",
      name: "P",
      blocks: [{ id: "evt", type: "event_command", fields: { command: "/start" } }],
    };
    const emptyBlock: IrBlock = { id: "evt", type: "event_command", fields: { command: "" } };
    const emptyReport = validateIr({ ...emptyField, blocks: [emptyBlock] });
    const fieldHint = buildDiagnosticHint(
      emptyReport.diagnostics,
      { ...emptyField, blocks: [emptyBlock] },
      en as Messages,
    );
    expect(fieldHint?.plan).toMatchObject({ kind: "set_field", blockId: "evt", field: "command" });
    expect((fieldHint?.plan as { value?: string } | undefined)?.value).toBe("/start");

    const badCommand: ProjectIr = {
      irVersion: 1,
      projectId: "p",
      name: "P",
      blocks: [{ id: "evt", type: "event_command", fields: { command: "start" } }],
    };
    const cmdHint = buildDiagnosticHint(
      validateIr(badCommand).diagnostics,
      badCommand,
      en as Messages,
    );
    expect(cmdHint?.plan).toMatchObject({ kind: "set_field", field: "command", value: "/start" });

    expect(SOCKET_TYPES.every((socket) => localizedSocket(socket, en as Messages).length > 0)).toBe(
      true,
    );
    expect(
      buildDiagnosticHint(
        [],
        { irVersion: 1, projectId: "p", name: "P", blocks: [] },
        en as Messages,
      ),
    ).toBeNull();
    expect(getGalleryItem("welcome")?.templateId).toBe("welcome");
    expect(getGalleryItem("nope")).toBeNull();
    expect(tourProgressId("gallery", "welcome")).toBe("gallery:welcome");
  });
});
