import { useEffect, useRef, useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import {
  ONBOARDING_STEPS,
  onboardingStepId,
  type OnboardingProgress,
} from "../onboarding/onboarding";

interface FirstTenMinutesProps {
  progress: OnboardingProgress;
  projectName: string;
  onRename: (name: string) => void;
  onBreak: () => void;
  onFix: () => void;
  onSimulate: () => void;
  onOpenExport: () => void;
  onAdvance: () => void;
  onSkip: () => void;
}

export function FirstTenMinutes({
  progress,
  projectName,
  onRename,
  onBreak,
  onFix,
  onSimulate,
  onOpenExport,
  onAdvance,
  onSkip,
}: FirstTenMinutesProps) {
  const { t, number } = useI18n();
  const [draftName, setDraftName] = useState(projectName);
  const renameRef = useRef<HTMLInputElement>(null);
  const stepId = onboardingStepId(progress);
  const stepIndex = progress.step + 1;
  const stepCount = ONBOARDING_STEPS.length;

  useEffect(() => {
    setDraftName(projectName);
  }, [projectName]);

  useEffect(() => {
    if (stepId === "rename") {
      renameRef.current?.focus();
      renameRef.current?.select();
    }
  }, [stepId]);

  function next(action?: () => void) {
    action?.();
    onAdvance();
  }

  return (
    <section className="onboarding-card" aria-labelledby="onboarding-title" data-step={stepId}>
      <div className="onboarding-header">
        <div>
          <p className="eyebrow">{t.onboarding.eyebrow}</p>
          <h2 id="onboarding-title">{t.onboarding.title}</h2>
        </div>
        <button type="button" className="text-button" onClick={onSkip}>
          {t.onboarding.skip}
        </button>
      </div>
      <div className="onboarding-progress" aria-label={t.onboarding.progress}>
        <span>
          {interpolate(t.onboarding.progressCount, {
            current: number(stepIndex),
            total: number(stepCount),
          })}
        </span>
        <div className="onboarding-dots" aria-hidden="true">
          {ONBOARDING_STEPS.map((id, index) => (
            <span key={id} className={index <= progress.step ? "done" : ""} />
          ))}
        </div>
      </div>
      <p className="onboarding-step">{t.onboarding.stepName[stepId]}</p>
      <p className="field-hint">{t.onboarding.stepText[stepId]}</p>

      {stepId === "template" ? (
        <button type="button" className="primary-button" onClick={() => next()}>
          <span>{t.onboarding.next}</span>
          <Icon name="arrow" size={18} className="icon-forward" />
        </button>
      ) : null}

      {stepId === "rename" ? (
        <div className="onboarding-inline">
          <label htmlFor="onboarding-rename">{t.onboarding.renameLabel}</label>
          <input
            id="onboarding-rename"
            ref={renameRef}
            value={draftName}
            maxLength={80}
            dir="auto"
            onChange={(event) => setDraftName(event.target.value)}
          />
          <button
            type="button"
            className="primary-button"
            disabled={draftName.trim().length === 0}
            onClick={() => next(() => onRename(draftName.trim()))}
          >
            {t.onboarding.renameButton}
          </button>
        </div>
      ) : null}

      {stepId === "break" ? (
        <button type="button" className="primary-button" onClick={() => next(onBreak)}>
          {t.onboarding.breakButton}
        </button>
      ) : null}

      {stepId === "fix" ? (
        <button type="button" className="primary-button" onClick={() => next(onFix)}>
          <Icon name="check" size={18} />
          <span>{t.onboarding.fixButton}</span>
        </button>
      ) : null}

      {stepId === "simulate" ? (
        <button type="button" className="primary-button" onClick={() => next(onSimulate)}>
          {t.onboarding.simulateButton}
        </button>
      ) : null}

      {stepId === "export" ? (
        <button type="button" className="primary-button" onClick={onOpenExport}>
          <Icon name="export" size={18} />
          <span>{t.onboarding.exportButton}</span>
        </button>
      ) : null}
      <p className="onboarding-safe">
        <Icon name="check" size={15} />
        <span>{t.onboarding.safeNote}</span>
      </p>
    </section>
  );
}
