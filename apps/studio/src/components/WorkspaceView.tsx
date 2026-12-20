import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectSummary } from "../projects";
import { PageHeader } from "./PageHeader";

interface WorkspaceViewProps {
  project: ProjectSummary;
  onBack: () => void;
  onNewProject: () => void;
}

export function WorkspaceView({ project, onBack, onNewProject }: WorkspaceViewProps) {
  const { t, date } = useI18n();

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.workspace.badge}
        title={t.workspace.title}
        subtitle={t.workspace.subtitle}
      />

      <section className="panel workspace-panel">
        <div className="workspace-mascot" aria-hidden="true">
          <Icon name="mascot" size={96} />
        </div>
        <p className="workspace-label">{t.newProject.nameLabel}</p>
        <h2 className="workspace-project-name">
          <bdi>{project.name}</bdi>
        </h2>
        <p className="workspace-date">
          {interpolate(t.recent.lastOpened, { date: date(project.updatedAt) })}
        </p>
        <div className="workspace-actions">
          <button type="button" className="primary-button big-button" onClick={onNewProject}>
            <Icon name="new" size={20} />
            <span>{t.workspace.newProject}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
