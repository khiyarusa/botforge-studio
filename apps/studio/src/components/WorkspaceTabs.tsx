import { Icon } from "@botforge/ui";

import { interpolate, useI18n } from "../i18n";
import type { ProjectSummary } from "../projects";

interface WorkspaceTabsProps {
  projects: readonly ProjectSummary[];
  openIds: readonly string[];
  activeId: string | null;
  onSwitchTab: (projectId: string) => void;
  onCloseTab: (projectId: string) => void;
}

export function WorkspaceTabs({
  projects,
  openIds,
  activeId,
  onSwitchTab,
  onCloseTab,
}: WorkspaceTabsProps) {
  const { t } = useI18n();
  const tabs = openIds
    .map((id) => projects.find((project) => project.id === id))
    .filter((project): project is ProjectSummary => Boolean(project));
  if (tabs.length === 0) {
    return null;
  }
  return (
    <nav className="workspace-tabs" aria-label={t.tabs.label}>
      <div className="workspace-tab-list" role="tablist" aria-label={t.tabs.label}>
        {tabs.map((project) => {
          const active = project.id === activeId;
          return (
            <div key={project.id} className={`workspace-tab${active ? " active" : ""}`}>
              <button
                type="button"
                role="tab"
                aria-selected={active}
                className="workspace-tab-button"
                onClick={() => onSwitchTab(project.id)}
              >
                <Icon name="template" size={15} />
                <span>
                  <bdi>{project.name}</bdi>
                </span>
              </button>
              <button
                type="button"
                className="workspace-tab-close"
                aria-label={interpolate(t.tabs.closeLabel, { name: project.name })}
                onClick={() => onCloseTab(project.id)}
              >
                <Icon name="close" size={13} />
              </button>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
