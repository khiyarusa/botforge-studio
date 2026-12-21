import { useState, type FormEvent } from "react";

import type { TemplatePackage } from "../community/model";

import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { StarterSource } from "../starters";
import { ImportersDialog } from "./ImportersDialog";
import { PageHeader } from "./PageHeader";

interface NewProjectViewProps {
  source?: StarterSource;
  onBack: () => void;
  onCreate: (name: string) => void;
  onImportTemplate?: (pkg: TemplatePackage) => void;
}

export function NewProjectView({
  source,
  onBack,
  onCreate,
  onImportTemplate,
}: NewProjectViewProps) {
  const { t } = useI18n();
  const fallbackName = source?.name ?? t.newProject.defaultName;
  const [name, setName] = useState(fallbackName);
  const [importOpen, setImportOpen] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onCreate(name.trim() || fallbackName);
  }

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.newProject.eyebrow}
        title={t.newProject.title}
        subtitle={t.newProject.subtitle}
      />

      <section className="panel narrow-panel">
        {source ? (
          <p className="source-note">
            <Icon name={source.kind === "template" ? "template" : "examples"} size={18} />
            <span>
              <bdi>
                {interpolate(
                  source.kind === "template" ? t.newProject.templateNote : t.newProject.exampleNote,
                  { name: source.name },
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
