import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectSummary } from "../projects";
import { PageHeader } from "./PageHeader";

interface RecentViewProps {
  projects: readonly ProjectSummary[];
  onBack: () => void;
  onNewProject: () => void;
  onOpenProject: (projectId: string) => void;
}

export function RecentView({ projects, onBack, onNewProject, onOpenProject }: RecentViewProps) {
  const { t, date } = useI18n();

  return (
    <div className="view">
      <PageHeader
        onBack={onBack}
        eyebrow={t.recent.eyebrow}
        title={t.recent.title}
        subtitle={t.recent.subtitle}
      />

      {projects.length === 0 ? (
        <section className="panel empty-state">
          <div className="empty-mascot" aria-hidden="true">
            <Icon name="mascot" size={72} />
          </div>
          <h2>{t.recent.emptyTitle}</h2>
          <p>{t.recent.emptyText}</p>
          <button type="button" className="primary-button big-button" onClick={onNewProject}>
            <Icon name="new" size={22} />
            <span>{t.recent.newProject}</span>
          </button>
        </section>
      ) : (
        <ul className="project-list">
          {projects.map((project) => (
            <li key={project.id} className="project-row">
              <div className="project-row-info">
                <h2>
                  <bdi>{project.name}</bdi>
                </h2>
                <p>
                  {interpolate(t.recent.lastOpened, {
                    date: date(project.updatedAt),
                  })}
                </p>
              </div>
              <button
                type="button"
                className="primary-button"
                onClick={() => onOpenProject(project.id)}
                aria-label={interpolate(t.recent.openLabel, { name: project.name })}
              >
                <span>{t.recent.open}</span>
                <Icon name="arrow" size={18} className="icon-forward" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
