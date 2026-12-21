import { useState } from "react";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectIr } from "../ir/types";
import {
  createScenario,
  createScenarioStep,
  runScenario,
  type ProjectScenario,
  type ScenarioResult,
} from "../simulator/scenario";

interface ScenarioPanelProps {
  getIr: () => ProjectIr;
  scenarios: readonly ProjectScenario[];
  onChange: (scenarios: ProjectScenario[]) => void;
}

export function ScenarioPanel({ getIr, scenarios, onChange }: ScenarioPanelProps) {
  const { t } = useI18n();
  const [results, setResults] = useState<Record<string, ScenarioResult>>({});

  function updateScenario(
    scenarioId: string,
    updater: (scenario: ProjectScenario) => ProjectScenario,
  ) {
    onChange(
      scenarios.map((scenario) => (scenario.id === scenarioId ? updater(scenario) : scenario)),
    );
  }

  function addScenario() {
    const name =
      scenarios.length === 0
        ? t.scenarios.defaultName
        : `${t.scenarios.defaultName} ${scenarios.length + 1}`;
    onChange([...scenarios, createScenario(name)]);
  }

  function removeScenario(scenarioId: string) {
    onChange(scenarios.filter((scenario) => scenario.id !== scenarioId));
    setResults((current) => {
      const next = { ...current };
      delete next[scenarioId];
      return next;
    });
  }

  function runOne(scenario: ProjectScenario) {
    setResults((current) => ({
      ...current,
      [scenario.id]: runScenario(getIr(), scenario, {
        fakeUserName: t.simulator.userName,
      }),
    }));
  }

  function runAll() {
    const ir = getIr();
    setResults(
      Object.fromEntries(
        scenarios.map((scenario) => [
          scenario.id,
          runScenario(ir, scenario, { fakeUserName: t.simulator.userName }),
        ]),
      ),
    );
  }

  const runResults = scenarios
    .map((scenario) => results[scenario.id])
    .filter((result): result is ScenarioResult => Boolean(result));

  return (
    <section className="side-card scenarios-panel" aria-labelledby="scenarios-panel-title">
      <div className="side-card-header">
        <h2 id="scenarios-panel-title">{t.scenarios.title}</h2>
        <div className="scenario-header-actions">
          {scenarios.length > 0 ? (
            <button type="button" className="text-button" onClick={runAll}>
              {t.scenarios.runAll}
            </button>
          ) : null}
          <button type="button" className="text-button" onClick={addScenario}>
            <Icon name="new" size={16} />
            <span>{t.scenarios.addScenario}</span>
          </button>
        </div>
      </div>
      <p className="side-subtitle">{t.scenarios.subtitle}</p>
      {runResults.length > 0 ? (
        <p
          className={`scenario-summary ${runResults.every((result) => result.passed) ? "scenario-passed" : "scenario-failed"}`}
          role="status"
          aria-live="polite"
        >
          {runResults.every((result) => result.passed)
            ? t.scenarios.allPassed
            : t.scenarios.someFailed}
        </p>
      ) : null}

      {scenarios.length === 0 ? (
        <div className="side-empty-block">
          <p className="side-empty">
            <strong>{t.scenarios.emptyTitle}</strong>
          </p>
          <p className="side-empty">{t.scenarios.emptyText}</p>
          <button type="button" className="secondary-button" onClick={addScenario}>
            <Icon name="new" size={18} />
            <span>{t.scenarios.addScenario}</span>
          </button>
        </div>
      ) : (
        <div className="scenario-list">
          {scenarios.map((scenario) => {
            const result = results[scenario.id];
            return (
              <article key={scenario.id} className="scenario-card">
                <div className="scenario-header">
                  <label className="visually-hidden" htmlFor={`scenario-name-${scenario.id}`}>
                    {t.scenarios.scenarioName}
                  </label>
                  <input
                    id={`scenario-name-${scenario.id}`}
                    type="text"
                    value={scenario.name}
                    aria-label={t.scenarios.scenarioName}
                    onChange={(event) =>
                      updateScenario(scenario.id, (current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="icon-button small-icon-button"
                    onClick={() => removeScenario(scenario.id)}
                    aria-label={`${t.scenarios.removeScenario} — ${scenario.name}`}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>

                <ol className="scenario-steps">
                  {scenario.steps.map((step, stepIndex) => (
                    <li key={step.id} className="scenario-step">
                      <div className="scenario-step-fields">
                        <label htmlFor={`scenario-${scenario.id}-${step.id}-send`}>
                          {t.scenarios.sendLabel}
                        </label>
                        <input
                          id={`scenario-${scenario.id}-${step.id}-send`}
                          type="text"
                          value={step.input}
                          placeholder={t.scenarios.sendPlaceholder}
                          dir="auto"
                          onChange={(event) =>
                            updateScenario(scenario.id, (current) => ({
                              ...current,
                              steps: current.steps.map((item) =>
                                item.id === step.id ? { ...item, input: event.target.value } : item,
                              ),
                            }))
                          }
                        />
                        <label htmlFor={`scenario-${scenario.id}-${step.id}-expect`}>
                          {t.scenarios.expectLabel}
                        </label>
                        <input
                          id={`scenario-${scenario.id}-${step.id}-expect`}
                          type="text"
                          value={step.expect}
                          placeholder={t.scenarios.expectPlaceholder}
                          dir="auto"
                          onChange={(event) =>
                            updateScenario(scenario.id, (current) => ({
                              ...current,
                              steps: current.steps.map((item) =>
                                item.id === step.id
                                  ? { ...item, expect: event.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                        <label htmlFor={`scenario-${scenario.id}-${step.id}-error`}>
                          {t.scenarios.expectError}
                        </label>
                        <input
                          id={`scenario-${scenario.id}-${step.id}-error`}
                          type="text"
                          value={step.expectError ?? ""}
                          placeholder={t.scenarios.expectErrorPlaceholder}
                          dir="auto"
                          onChange={(event) =>
                            updateScenario(scenario.id, (current) => ({
                              ...current,
                              steps: current.steps.map((item) =>
                                item.id === step.id
                                  ? { ...item, expectError: event.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                        <label htmlFor={`scenario-${scenario.id}-${step.id}-button`}>
                          {t.scenarios.button}
                        </label>
                        <input
                          id={`scenario-${scenario.id}-${step.id}-button`}
                          type="text"
                          value={step.button ?? ""}
                          placeholder={t.scenarios.buttonPlaceholder}
                          dir="auto"
                          onChange={(event) =>
                            updateScenario(scenario.id, (current) => ({
                              ...current,
                              steps: current.steps.map((item) =>
                                item.id === step.id
                                  ? { ...item, button: event.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          updateScenario(scenario.id, (current) => ({
                            ...current,
                            steps: current.steps.filter((item) => item.id !== step.id),
                          }))
                        }
                        aria-label={`${t.scenarios.removeStep} ${stepIndex + 1}`}
                      >
                        {t.scenarios.removeStep}
                      </button>
                    </li>
                  ))}
                </ol>

                <div className="scenario-actions">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      updateScenario(scenario.id, (current) => ({
                        ...current,
                        steps: [...current.steps, createScenarioStep()],
                      }))
                    }
                  >
                    <Icon name="new" size={16} />
                    <span>{t.scenarios.addStep}</span>
                  </button>
                  <button type="button" className="primary-button" onClick={() => runOne(scenario)}>
                    {t.scenarios.run}
                  </button>
                </div>

                {result ? (
                  <div
                    className={`scenario-result ${result.passed ? "scenario-passed" : "scenario-failed"}`}
                    role="status"
                    aria-live="polite"
                  >
                    <strong>{result.passed ? t.scenarios.passed : t.scenarios.failed}</strong>
                    <p>{result.passed ? t.scenarios.resultPassed : t.scenarios.resultFailed}</p>
                    {scenario.steps.length === 0 ? (
                      <p>{t.scenarios.emptyScenario}</p>
                    ) : (
                      <ul>
                        {result.steps.map((stepResult) => {
                          const missing =
                            stepResult.input.trim().length === 0 ||
                            (stepResult.expected.trim().length === 0 &&
                              (stepResult.expectedError ?? "").trim().length === 0);
                          return (
                            <li
                              key={stepResult.stepId}
                              className={stepResult.passed ? "step-ok" : "step-bad"}
                            >
                              <span>
                                {missing
                                  ? t.scenarios.stepMissing
                                  : `${stepResult.input} → ${
                                      stepResult.actual.length > 0
                                        ? stepResult.actual.join(" | ")
                                        : t.scenarios.noReply
                                    }`}
                              </span>
                              {stepResult.errors.length > 0 ? (
                                <small>
                                  {interpolate(t.scenarios.stepErrors, {
                                    errors: stepResult.errors.join(" | "),
                                  })}
                                </small>
                              ) : null}
                              {!stepResult.passed && !missing ? (
                                <small>
                                  {interpolate(t.scenarios.actual, {
                                    actual:
                                      stepResult.actual.length > 0
                                        ? stepResult.actual.join(" | ")
                                        : t.scenarios.noReply,
                                  })}
                                  {" · "}
                                  {t.scenarios.expectLabel}: {stepResult.expected}
                                </small>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
