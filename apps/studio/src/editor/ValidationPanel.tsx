import { useState } from "react";

import { Icon } from "@botforge/ui";

import { ProgressCreature } from "../components/ProgressCreature";

import { useI18n, interpolate } from "../i18n";
import { describeDiagnostic } from "../ir/diagnostics";
import type { ProjectIr, ValidationReport } from "../ir/types";
import { explainBlock } from "../learning/block-explain";
import { canRepairDiagnostic, inlineValidationHints, repairProjectIr } from "../v4/errors";

interface ValidationPanelProps {
  report: ValidationReport | null;
  checking: boolean;
  ir: ProjectIr;
  onFocusBlock: (blockId: string) => void;
  onApplyFix?: (nextIr: ProjectIr) => void;
}

export function ValidationPanel({
  report,
  checking,
  ir,
  onFocusBlock,
  onApplyFix,
}: ValidationPanelProps) {
  const { t, number, locale } = useI18n();
  const [explainedKey, setExplainedKey] = useState<string | null>(null);
  const diagnostics = report?.diagnostics ?? [];
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  const warnings = diagnostics.filter((diagnostic) => diagnostic.severity === "warning");
  const hints = inlineValidationHints(ir);

  let summary = t.validation.checking;
  let summaryTone = "neutral";
  if (!checking && report) {
    if (errors.length > 0) {
      summary = interpolate(t.validation.errorsCount, { count: number(errors.length) });
      summaryTone = "error";
    } else if (warnings.length > 0) {
      summary = interpolate(t.validation.readyWithWarnings, { count: number(warnings.length) });
      summaryTone = "warning";
    } else {
      summary = t.validation.allGood;
      summaryTone = "ok";
    }
  }

  return (
    <section className="side-card validation-panel" aria-labelledby="validation-panel-title">
      <div className="side-card-header">
        <h2 id="validation-panel-title">{t.validation.title}</h2>
        <span className={`status-pill status-${summaryTone}`} role="status" aria-live="polite">
          {checking ? <ProgressCreature decorative /> : null}
          {summary}
        </span>
      </div>

      {diagnostics.length > 0 ? (
        <ul className="diagnostic-list">
          {diagnostics.map((diagnostic, index) => {
            const described = describeDiagnostic(diagnostic, ir, t);
            const key = `${diagnostic.code}-${diagnostic.blockId ?? index}-${index}`;
            const block = diagnostic.blockId
              ? ir.blocks.find((candidate) => candidate.id === diagnostic.blockId)
              : undefined;
            const blockExplanation = block ? explainBlock(block.type, t) : null;
            const expanded = explainedKey === key;
            const content = (
              <>
                <span
                  className={`diagnostic-dot diagnostic-${diagnostic.severity}`}
                  aria-hidden="true"
                />
                <span className="diagnostic-copy">
                  <strong>{described.message}</strong>
                  <span className="diagnostic-where">{described.where}</span>
                  <span className="diagnostic-fix">{described.fix}</span>
                  {diagnostic.blockId ? (
                    <span className="diagnostic-hint">{t.validation.clickToFind}</span>
                  ) : null}
                </span>
              </>
            );
            return (
              <li key={key} className="diagnostic-row">
                {diagnostic.blockId ? (
                  <button
                    type="button"
                    className={`diagnostic-item diagnostic-${diagnostic.severity}`}
                    onClick={() => onFocusBlock(diagnostic.blockId!)}
                  >
                    {content}
                  </button>
                ) : (
                  <div className={`diagnostic-item diagnostic-${diagnostic.severity}`}>
                    {content}
                  </div>
                )}
                <div className="diagnostic-actions">
                  {onApplyFix && canRepairDiagnostic(diagnostic) ? (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        const repaired = repairProjectIr(ir, diagnostic, locale);
                        if (repaired) onApplyFix(repaired);
                      }}
                    >
                      {t.validation.fixThis}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="text-button"
                    aria-expanded={expanded}
                    onClick={() => setExplainedKey(expanded ? null : key)}
                  >
                    {expanded ? t.learning.hideExplain : t.learning.explain}
                  </button>
                </div>
                {expanded ? (
                  <div className="diagnostic-explain">
                    <strong>{t.learning.whyItHappens}</strong>
                    <p>{described.message}</p>
                    <strong>{t.learning.howToFix}</strong>
                    <p>{described.fix}</p>
                    {blockExplanation ? (
                      <>
                        <strong>{t.learning.example}</strong>
                        <p>
                          <code>{blockExplanation.example}</code>
                        </p>
                        <strong>{t.learning.miniLesson}</strong>
                        <p>{blockExplanation.lesson}</p>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : !checking && report && errors.length === 0 ? (
        <p className="side-empty validation-ok">
          <Icon name="check" size={18} />
          <span>{t.validation.allGood}</span>
        </p>
      ) : null}
      {hints.length > 0 ? (
        <ul className="inline-hints" aria-label={t.validation.title}>
          {hints.map((hint) => (
            <li key={hint.id} className="field-hint" role="note">
              {locale === "fa" ? hint.fa : hint.en}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
