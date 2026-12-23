import { useEffect, useState } from "react";

import { getBlockDefinition } from "@botforge/blocks";
import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import {
  localizedText,
  type TourDefinition,
  type TutorialStepDefinition,
} from "../learning/tutorial-model";

interface SimulatorActionDetail {
  input: string;
  matched: boolean;
  replies: string[];
}

interface WorkspaceActionDetail {
  type: "block_add" | string;
  blockType?: string;
}

interface QuestCoachProps {
  tour: TourDefinition;
  stepIndex: number;
  onStep: (index: number) => void;
  onComplete: () => void;
  onSkip: () => void;
  onAssist: (step: TutorialStepDefinition) => void;
  onExplainBlock: (type: string) => void;
}

export function QuestCoach({
  tour,
  stepIndex,
  onStep,
  onComplete,
  onSkip,
  onAssist,
  onExplainBlock,
}: QuestCoachProps) {
  const { t, locale, number } = useI18n();
  const safeIndex = Math.min(Math.max(0, stepIndex), Math.max(0, tour.steps.length - 1));
  const step = tour.steps[safeIndex];
  const [adaptMessage, setAdaptMessage] = useState<string | null>(null);
  const [completedNote, setCompletedNote] = useState<string | null>(null);
  const blockTexts = t.blocks as unknown as Record<string, { name: string }>;
  const lex = t.tutorials as unknown as {
    galleryTour?: Record<string, string>;
  };
  void lex;

  useEffect(() => {
    setAdaptMessage(null);
    setCompletedNote(null);
  }, [tour.id, stepIndex]);

  // Highlight the real UI location this step is talking about.
  useEffect(() => {
    if (!step?.target || typeof document === "undefined") {
      return;
    }
    const element = document.querySelector(step.target);
    if (!element) {
      return;
    }
    element.classList.add("tour-highlight");
    return () => {
      element.classList.remove("tour-highlight");
    };
  }, [step]);

  // Wait for the actual simulator or canvas action; adapt calmly if the user
  // tries something else first.
  useEffect(() => {
    if (!step || step.kind !== "wait") {
      return;
    }
    const advance = () => {
      setAdaptMessage(null);
      setCompletedNote(localizedText(step.successText, locale) || t.tutorials.stepDone);
      if (safeIndex >= tour.steps.length - 1) {
        onComplete();
      } else {
        onStep(safeIndex + 1);
      }
    };
    const handleSimulator = (event: Event) => {
      if (step.action !== "simulate_reply") {
        return;
      }
      const detail = (event as CustomEvent<SimulatorActionDetail>).detail;
      if (!detail) {
        return;
      }
      const expectedCommand = step.command ?? "/start";
      const input = detail.input.trim();
      const normalizedInput = input.toLocaleLowerCase();
      const normalizedCommand = expectedCommand.trim().toLocaleLowerCase();
      if (normalizedInput !== normalizedCommand) {
        setAdaptMessage(
          interpolate(t.tutorials.adaptWrongCommand, {
            input: input.length > 0 ? input : "…",
            command: expectedCommand,
          }),
        );
        return;
      }
      if (!detail.matched) {
        setAdaptMessage(
          interpolate(t.tutorials.adaptWrongCommand, {
            input,
            command: expectedCommand,
          }),
        );
        return;
      }
      if (
        step.expectText &&
        !detail.replies.some((reply) =>
          reply.toLocaleLowerCase().includes((step.expectText ?? "").toLocaleLowerCase()),
        )
      ) {
        setAdaptMessage(
          interpolate(t.tutorials.expectedReplyMissing, {
            expected: step.expectText,
            command: expectedCommand,
          }),
        );
        return;
      }
      advance();
    };
    const handleWorkspace = (event: Event) => {
      if (step.action !== "add_block") {
        return;
      }
      const detail = (event as CustomEvent<WorkspaceActionDetail>).detail;
      if (!detail || detail.type !== "block_add" || !detail.blockType) {
        return;
      }
      if (detail.blockType === step.blockType) {
        advance();
        return;
      }
      const names = t.blocks as unknown as Record<string, { name: string }>;
      const found = names[detail.blockType]?.name ?? detail.blockType;
      const wanted = (step.blockType && names[step.blockType]?.name) ?? step.blockType ?? "";
      setAdaptMessage(
        interpolate(t.tutorials.adaptWrongBlock, {
          found,
          wanted,
        }),
      );
    };
    window.addEventListener("botforge:simulator-action", handleSimulator);
    window.addEventListener("botforge:workspace-action", handleWorkspace);
    return () => {
      window.removeEventListener("botforge:simulator-action", handleSimulator);
      window.removeEventListener("botforge:workspace-action", handleWorkspace);
    };
  }, [step, safeIndex, tour.steps.length, tour.id, locale, t, onComplete, onStep]);

  if (!step) {
    return null;
  }
  const title = localizedText(step.title, locale);
  const body = localizedText(step.body, locale);
  const tip = localizedText(step.tip, locale);
  const waitHint = localizedText(step.waitHint, locale);
  const isLast = safeIndex >= tour.steps.length - 1;
  const isWait = step.kind === "wait";
  const focusDefinition = step.focusBlock ? getBlockDefinition(step.focusBlock) : undefined;
  const focusName = step.focusBlock ? (blockTexts[step.focusBlock]?.name ?? step.focusBlock) : "";
  const badgeName = tour.badge ? localizedText(tour.badge.name, locale) : "";

  return (
    <section
      className="lesson-coach quest-coach"
      aria-labelledby="quest-coach-title"
      data-tour-kind={tour.kind}
    >
      <div className="lesson-coach-head">
        <div>
          <p className="eyebrow">
            <Icon name={tour.kind === "quest" ? "sparkles" : "examples"} size={16} />
            <span>
              {tour.kind === "quest" ? t.tutorials.questsTitle : t.tutorials.tourIncluded}
            </span>
          </p>
          <h2 id="quest-coach-title">
            {tour.kind === "gallery" ? `${t.tutorials.tourIncluded}: ${tour.title}` : tour.title}
          </h2>
          <p className="panel-subtitle">{tour.summary}</p>
        </div>
        <div className="quest-coach-pills">
          <span className="status-pill status-warning">
            {interpolate(t.tutorials.stepProgress, {
              current: number(safeIndex + 1),
              total: number(tour.steps.length),
            })}
          </span>
          <span className="status-pill status-ok">
            {interpolate(t.tutorials.xp, { xp: number(tour.xp) })}
          </span>
        </div>
      </div>

      <ol className="lesson-dots" aria-hidden="true">
        {tour.steps.map((item, index) => (
          <li
            key={item.id}
            className={index < safeIndex ? "done" : index === safeIndex ? "current" : ""}
          />
        ))}
      </ol>

      <div className="lesson-coach-body">
        <h3>{title || step.id}</h3>
        <p>{body}</p>
        {tip ? (
          <p className="lesson-tip">
            <Icon name="sparkles" size={16} />
            <span>{tip}</span>
          </p>
        ) : null}
        {step.command && isWait ? (
          <p className="lesson-command">
            <span>{t.learning.tryCommand ?? ""}</span>
            <code>{step.command}</code>
          </p>
        ) : null}
        {step.target ? (
          <p className="quest-highlight-note">
            <Icon name="fit" size={15} />
            <span>{t.tutorials.highlightHint}</span>
          </p>
        ) : null}
        {step.focusBlock ? (
          <div className={`lesson-focus tone-${focusDefinition?.category ?? "events"}`}>
            <div>
              <small>{t.learning.focusBlock}</small>
              <strong>{focusName}</strong>
              <span>{blockTexts[step.focusBlock]?.name ?? step.focusBlock}</span>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => onExplainBlock(step.focusBlock!)}
              aria-label={interpolate(t.learning.explainBlockLabel, { name: focusName })}
            >
              <Icon name="learn" size={17} />
              <span>{t.learning.explain}</span>
            </button>
          </div>
        ) : null}
        {isWait ? (
          <p className="quest-wait" role="status">
            <Icon name="mascot" size={16} />
            <span>{completedNote ?? waitHint ?? t.tutorials.waiting}</span>
          </p>
        ) : null}
        {adaptMessage ? (
          <p className="quest-adapt" role="status">
            <Icon name="mascot" size={16} />
            <span>{adaptMessage}</span>
          </p>
        ) : null}
      </div>

      <div className="lesson-coach-actions">
        <button type="button" className="text-button" onClick={onSkip}>
          {t.tutorials.skipTour}
        </button>
        <div className="lesson-nav">
          {safeIndex > 0 ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() => onStep(safeIndex - 1)}
            >
              {t.tutorials.backStep}
            </button>
          ) : null}
          <button
            type="button"
            className="text-button"
            onClick={() => {
              if (step.focusBlock) {
                onExplainBlock(step.focusBlock);
              } else {
                setAdaptMessage(
                  localizedText(step.adaptHint ?? step.waitHint ?? step.body, locale),
                );
              }
            }}
          >
            {t.tutorials.showMe ?? "Show me"}
          </button>
          {isWait ? (
            <button type="button" className="primary-button" onClick={() => onAssist(step)}>
              <Icon name="sparkles" size={18} />
              <span>{t.tutorials.doItForMe}</span>
            </button>
          ) : isLast ? (
            <button type="button" className="primary-button" onClick={onComplete}>
              <Icon name="check" size={18} />
              <span>{t.tutorials.finishTour}</span>
            </button>
          ) : (
            <button type="button" className="primary-button" onClick={() => onStep(safeIndex + 1)}>
              <span>{t.tutorials.nextStep}</span>
              <Icon name="arrow" size={18} className="icon-forward" />
            </button>
          )}
        </div>
      </div>
      {badgeName && tour.kind === "quest" ? (
        <p className="quest-badge-note">
          <Icon name="sparkles" size={14} />
          <span>
            {t.tutorials.questBadge}: {badgeName}
          </span>
        </p>
      ) : null}
    </section>
  );
}
