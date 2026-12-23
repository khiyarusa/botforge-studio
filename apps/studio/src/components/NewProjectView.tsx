import { useState, type FormEvent } from "react";

import type { TemplatePackage } from "../community/model";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { StarterSource } from "../starters";
import { INTENT_GOALS, type IntentGoalId } from "../v5/intents";
import { ImportersDialog } from "./ImportersDialog";
import { PageHeader } from "./PageHeader";

interface NewProjectViewProps {
  source?: StarterSource;
  onBack: () => void;
  onCreate: (name: string, source?: StarterSource) => void;
  onImportTemplate?: (pkg: TemplatePackage) => void;
}

export function NewProjectView({
  source,
  onBack,
  onCreate,
  onImportTemplate,
}: NewProjectViewProps) {
  const { t, locale } = useI18n();
  const fallbackName = source?.name ?? t.newProject.defaultName;
  const [name, setName] = useState(fallbackName);
  const [selectedIntent, setSelectedIntent] = useState<IntentGoalId | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const text = (value: { en: string; fa: string }) => (locale === "fa" ? value.fa : value.en);
  const goal = INTENT_GOALS.find((item) => item.id === selectedIntent);
  const selectedSource: StarterSource | undefined =
    goal !== undefined ? { kind: "template", id: goal.templateId, name: text(goal.title) } : source;

  function chooseGoal(id: IntentGoalId) {
    const next = INTENT_GOALS.find((item) => item.id === id);
    if (!next) return;
    setSelectedIntent(id);
    setName(text(next.title));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onCreate(name.trim() || selectedSource?.name || fallbackName, selectedSource);
  }

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.newProject.eyebrow}
        title={t.newProject.title}
        subtitle={t.newProject.subtitle}
      />

      <section className="panel intent-panel" aria-labelledby="intent-title">
        <p className="eyebrow">{t.intents.eyebrow}</p>
        <h2 id="intent-title">{t.newProject.intentTitle}</h2>
        <p className="panel-subtitle">{t.newProject.intentSubtitle}</p>
        <div className="intent-grid">
          {INTENT_GOALS.map((item) => {
            const selected = selectedIntent === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`intent-card${selected ? " selected" : ""}`}
                aria-pressed={selected}
                onClick={() => chooseGoal(item.id)}
              >
                <span className={`card-icon tone-${item.tone}`} aria-hidden="true">
                  <Icon name={item.icon} size={24} />
                </span>
                <span className="card-copy">
                  <strong>{text(item.title)}</strong>
                  <small>{text(item.description)}</small>
                </span>
              </button>
            );
          })}
        </div>
        <p className="field-hint">{t.newProject.intentBlank}</p>
      </section>

      <section className="panel narrow-panel">
        {selectedSource ? (
          <p className="source-note">
            <Icon name={selectedSource.kind === "template" ? "template" : "examples"} size={18} />
            <span>
              <bdi>
                {interpolate(
                  selectedSource.kind === "template"
                    ? t.newProject.templateNote
                    : t.newProject.exampleNote,
                  { name: selectedSource.name },
                )}
              </bdi>
            </span>
          </p>
        ) : null}

        <form className="new-project-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="bot-name">{t.newProject.nameLabel}</label>
            <input
              id="bot-name"
              name="botName"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              dir="auto"
              autoComplete="off"
              maxLength={60}
            />
          </div>

          <p className="tip">
            <Icon name="sparkles" size={18} />
            <span>{t.newProject.tip}</span>
          </p>

          <button type="submit" className="primary-button big-button">
            <Icon name="sparkles" size={22} />
            <span>{t.newProject.create}</span>
          </button>
          {onImportTemplate ? (
            <button
              type="button"
              className="secondary-button big-button"
              onClick={() => setImportOpen(true)}
            >
              <Icon name="folder" size={20} />
              <span>{t.importers.open}</span>
            </button>
          ) : null}
        </form>
      </section>
      {importOpen && onImportTemplate ? (
        <ImportersDialog
          onClose={() => setImportOpen(false)}
          onImportTemplate={(pkg) => {
            setImportOpen(false);
            onImportTemplate(pkg);
          }}
        />
      ) : null}
    </div>
  );
}
