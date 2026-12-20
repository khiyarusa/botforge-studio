import { Icon } from "@botforge/ui";

import { useI18n, interpolate } from "../i18n";
import { describeDiagnostic } from "../ir/diagnostics";
import type { ProjectIr, ValidationReport } from "../ir/types";

interface ValidationPanelProps {
  report: ValidationReport | null;
  checking: boolean;
  ir: ProjectIr;
  onFocusBlock: (blockId: string) => void;
}

export function ValidationPanel({ report, checking, ir, onFocusBlock }: ValidationPanelProps) {
  const { t, number } = useI18n();
  const diagnostics = report?.diagnostics ?? [];
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === "error");
  const warnings = diagnostics.filter((diagnostic) => diagnostic.severity === "warning");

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
          {summary}
        </span>
      </div>

      {diagnostics.length > 0 ? (
        <ul className="diagnostic-list">
          {diagnostics.map((diagnostic, index) => {
            const described = describeDiagnostic(diagnostic, ir, t);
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
              <li key={`${diagnostic.code}-${diagnostic.blockId ?? index}-${index}`}>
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
    </section>
  );
}
