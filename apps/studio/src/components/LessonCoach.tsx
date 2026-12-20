import { getBlockDefinition } from "@botforge/blocks";
import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import { getLesson, getLessonText } from "../learning/lessons";

interface LessonCoachProps {
  lessonId: string;
  stepIndex: number;
  onStep: (index: number) => void;
  onComplete: () => void;
  onPause: () => void;
  onExplainBlock: (type: string) => void;
}

export function LessonCoach({
  lessonId,
  stepIndex,
  onStep,
  onComplete,
  onPause,
  onExplainBlock,
}: LessonCoachProps) {
  const { t, number } = useI18n();
  const lesson = getLesson(lessonId);
  if (!lesson) {
    return null;
  }
  const text = getLessonText(t, lesson.id);
  const safeIndex = Math.min(Math.max(0, stepIndex), lesson.steps.length - 1);
  const step = lesson.steps[safeIndex]!;
  const stepText = text.steps[step.id];
  const blockTexts = t.blocks as unknown as Record<string, { name: string; description: string }>;
  const focusDefinition = step.focusBlock ? getBlockDefinition(step.focusBlock) : undefined;
  const focusName = step.focusBlock ? (blockTexts[step.focusBlock]?.name ?? step.focusBlock) : "";
  const isLast = safeIndex >= lesson.steps.length - 1;

  return (
    <section className="lesson-coach" aria-labelledby="lesson-coach-title">
      <div className="lesson-coach-head">
        <div>
          <p className="eyebrow">
            <Icon name="learn" size={16} />
            <span>{t.learning.coachTitle}</span>
          </p>
          <h2 id="lesson-coach-title">{text.title}</h2>
        </div>
        <span className="status-pill status-ok">
          {interpolate(t.learning.stepLabel, {
            current: number(safeIndex + 1),
            total: number(lesson.steps.length),
          })}
        </span>
      </div>

      <ol className="lesson-dots" aria-hidden="true">
        {lesson.steps.map((item, index) => (
          <li
            key={item.id}
            className={index < safeIndex ? "done" : index === safeIndex ? "current" : ""}
          />
        ))}
      </ol>

      <div className="lesson-coach-body">
        <h3>{stepText?.title ?? step.id}</h3>
        <p>{stepText?.body ?? ""}</p>
        {stepText?.tip ? (
          <p className="lesson-tip">
            <Icon name="sparkles" size={16} />
            <span>{stepText.tip}</span>
          </p>
        ) : null}
        {step.command ? (
          <p className="lesson-command">
            <span>{t.learning.tryCommand ?? ""}</span>
            <code>{step.command}</code>
          </p>
        ) : null}
        {step.focusBlock ? (
          <div className={`lesson-focus tone-${focusDefinition?.category ?? "events"}`}>
            <div>
              <small>{t.learning.focusBlock}</small>
              <strong>{focusName}</strong>
              <span>{blockTexts[step.focusBlock]?.description ?? ""}</span>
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
      </div>

      <div className="lesson-coach-actions">
        <button type="button" className="text-button" onClick={onPause}>
          {t.learning.pauseLesson}
        </button>
        <div className="lesson-nav">
          <button
            type="button"
            className="secondary-button"
            onClick={() => onStep(safeIndex - 1)}
            disabled={safeIndex === 0}
          >
            {t.learning.backStep}
          </button>
          {isLast ? (
            <button type="button" className="primary-button" onClick={onComplete}>
              <Icon name="check" size={18} />
              <span>{t.learning.finishLesson}</span>
            </button>
          ) : (
            <button type="button" className="primary-button" onClick={() => onStep(safeIndex + 1)}>
              <span>{t.learning.nextStep}</span>
              <Icon name="arrow" size={18} className="icon-forward" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
