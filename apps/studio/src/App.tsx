import { useEffect, useRef, useState, type RefObject } from "react";

import { AdvancedPanel } from "./components/AdvancedPanel";
import { CommunityView } from "./components/CommunityView";
import { ExamplesView } from "./components/ExamplesView";
import { Header } from "./components/Header";
import { MascotHost } from "./components/Mascot";
import { HomeView } from "./components/HomeView";
import { LearnView } from "./components/LearnView";
import { NewProjectView } from "./components/NewProjectView";
import { RecentView } from "./components/RecentView";
import { TemplatesView } from "./components/TemplatesView";
import { EditorView } from "./editor/EditorView";
import { I18nProvider, useI18n } from "./i18n";
import {
  createProjectFile,
  emptyWorkspaceState,
  fileToProjectSummary,
  loadProjectDocument,
  saveProjectDocument,
  type BotForgeProjectFile,
} from "./project-file";
import {
  createProjectId,
  loadProjects,
  saveProjects,
  upsertProject,
  type ProjectSummary,
} from "./projects";
import {
  completeLessonProgress,
  loadLearningProgress,
  saveLearningProgress,
  setLessonStepProgress,
  startLessonProgress,
  type LearningProgress,
} from "./learning/progress";
import { getLesson } from "./learning/lessons";
import type { PluginManifest } from "@botforge/blocks";
import {
  installPluginText,
  loadInstalledPlugins,
  removeInstalledPlugin,
  saveInstalledPlugins,
} from "./packs/registry";
import { defaultSettings, loadSettings, saveSettings, type AppSettings } from "./settings";
import type { StarterSource } from "./starters";
import {
  advanceOnboarding,
  completeOnboarding,
  loadOnboardingProgress,
  saveOnboardingProgress,
  skipOnboarding,
  startOnboarding,
  type OnboardingProgress,
} from "./onboarding/onboarding";
import type { TemplatePackage } from "./community/model";
import {
  irToWorkspaceState,
  templateDatabase,
  templateMiniApp,
  templateWorkspaceState,
} from "./templates";

type View =
  | { name: "home" }
  | { name: "new"; source?: StarterSource }
  | { name: "templates" }
  | { name: "community" }
  | { name: "examples" }
  | { name: "learn" }
  | { name: "recent" }
  | { name: "workspace"; projectId: string; session: number };

interface StudioFrameProps {
  settings: AppSettings;
  view: View;
  projects: readonly ProjectSummary[];
  advancedOpen: boolean;
  advancedButtonRef: RefObject<HTMLButtonElement>;
  learningProgress: LearningProgress;
  onboardingProgress: OnboardingProgress;
  plugins: readonly PluginManifest[];
  onInstallPlugin: (rawText: string) => { ok: boolean; errors: string[] };
  onRemovePlugin: (pluginId: string) => void;
  onStartLesson: (lessonId: string, projectName: string) => void;
  onContinueLesson: () => void;
  onStartTour: (name: string) => void;
  onOnboardingAdvance: () => void;
  onOnboardingComplete: () => void;
  onOnboardingSkip: () => void;
  onTutorialStep: (stepIndex: number) => void;
  onTutorialComplete: () => void;
  onTutorialPause: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenAdvanced: () => void;
  onCloseAdvanced: () => void;
  onResetSettings: () => void;
  onHome: () => void;
  onNewProject: () => void;
  onTemplates: () => void;
  onCommunity: () => void;
  onUseCommunityTemplate: (pkg: TemplatePackage) => void;
  onExamples: () => void;
  onLearn: () => void;
  onContinue: () => void;
  onUseStarter: (source: StarterSource) => void;
  onCreateProject: (name: string, source?: StarterSource) => void;
  onOpenProject: (projectId: string) => void;
  onProjectSaved: (project: ProjectSummary) => void;
  onImportProject: (file: BotForgeProjectFile) => void;
}

function StudioFrame({
  settings,
  view,
  projects,
  advancedOpen,
  advancedButtonRef,
  learningProgress,
  onboardingProgress,
  plugins,
  onInstallPlugin,
  onRemovePlugin,
  onStartLesson,
  onContinueLesson,
  onStartTour,
  onOnboardingAdvance,
  onOnboardingComplete,
  onOnboardingSkip,
  onTutorialStep,
  onTutorialComplete,
  onTutorialPause,
  onUpdateSettings,
  onOpenAdvanced,
  onCloseAdvanced,
  onResetSettings,
  onHome,
  onNewProject,
  onTemplates,
  onCommunity,
  onUseCommunityTemplate,
  onExamples,
  onLearn,
  onContinue,
  onUseStarter,
  onCreateProject,
  onOpenProject,
  onProjectSaved,
  onImportProject,
}: StudioFrameProps) {
  const { t, dir } = useI18n();
  const activeProject =
    view.name === "workspace"
      ? projects.find((project) => project.id === view.projectId)
      : undefined;
  const activeTutorial =
    activeProject &&
    learningProgress.activeLessonId &&
    learningProgress.activeProjectId === activeProject.id
      ? {
          lessonId: learningProgress.activeLessonId,
          stepIndex: learningProgress.activeStepIndex,
          onStep: onTutorialStep,
          onComplete: onTutorialComplete,
          onPause: onTutorialPause,
        }
      : undefined;

  return (
    <div className="app" dir={dir}>
      <a className="skip-link" href="#main-content">
        {t.app.skipToMain}
      </a>

      <Header
        theme={settings.theme}
        advancedOpen={advancedOpen}
        advancedButtonRef={advancedButtonRef}
        onToggleLanguage={() =>
          onUpdateSettings({ locale: settings.locale === "en" ? "fa" : "en" })
        }
        onToggleTheme={() =>
          onUpdateSettings({ theme: settings.theme === "light" ? "dark" : "light" })
        }
        onOpenAdvanced={onOpenAdvanced}
      />

      <main id="main-content" className="app-main" tabIndex={-1} dir={dir}>
        {view.name === "home" ? (
          <HomeView
            projects={projects}
            onboardingProgress={onboardingProgress}
            onStartTour={onStartTour}
            onNewProject={onNewProject}
            onTemplates={onTemplates}
            onContinue={onContinue}
            onLearn={onLearn}
            onExamples={onExamples}
          />
        ) : null}

        {view.name === "new" ? (
          <NewProjectView
            source={view.source}
            onBack={onHome}
            onCreate={(name) => onCreateProject(name, view.source)}
          />
        ) : null}

        {view.name === "templates" ? (
          <TemplatesView onBack={onHome} onUse={onUseStarter} onCommunity={onCommunity} />
        ) : null}

        {view.name === "community" ? (
          <CommunityView
            onBack={onHome}
            projects={projects}
            onUseTemplate={onUseCommunityTemplate}
            onInstallPlugin={onInstallPlugin}
          />
        ) : null}

        {view.name === "examples" ? (
          <ExamplesView
            onBack={onHome}
            onUse={(source) => onUseStarter({ ...source, kind: "example" })}
          />
        ) : null}

        {view.name === "learn" ? (
          <LearnView
            onBack={onHome}
            progress={learningProgress}
            onStartLesson={onStartLesson}
            onContinueLesson={onContinueLesson}
          />
        ) : null}

        {view.name === "recent" ? (
          <RecentView
            projects={projects}
            onBack={onHome}
            onNewProject={onNewProject}
            onOpenProject={onOpenProject}
          />
        ) : null}

        {view.name === "workspace" && activeProject ? (
          <EditorView
            key={`${activeProject.id}:${view.session}`}
            project={activeProject}
            settings={settings}
            plugins={plugins}
            tutorial={activeTutorial}
            onboardingProgress={onboardingProgress}
            onOnboardingAdvance={onOnboardingAdvance}
            onOnboardingComplete={onOnboardingComplete}
            onOnboardingSkip={onOnboardingSkip}
            onBackHome={onHome}
            onProjectSaved={onProjectSaved}
            onImportProject={onImportProject}
          />
        ) : null}
      </main>

      {advancedOpen ? (
        <AdvancedPanel
          settings={settings}
          projectCount={projects.length}
          projectOpen={view.name === "workspace"}
          plugins={plugins}
          onInstallPlugin={onInstallPlugin}
          onRemovePlugin={onRemovePlugin}
          onChange={onUpdateSettings}
          onClose={onCloseAdvanced}
          onReset={onResetSettings}
        />
      ) : null}
      <MascotHost />
    </div>
  );
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [projects, setProjects] = useState<ProjectSummary[]>(() => loadProjects());
  const [view, setView] = useState<View>({ name: "home" });
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [learningProgress, setLearningProgress] = useState<LearningProgress>(() =>
    loadLearningProgress(),
  );
  const [onboardingProgress, setOnboardingProgress] = useState<OnboardingProgress>(() =>
    loadOnboardingProgress(),
  );
  const [plugins, setPlugins] = useState<PluginManifest[]>(() => loadInstalledPlugins().plugins);
  const advancedButtonRef = useRef<HTMLButtonElement>(null);
  const wasAdvancedOpen = useRef(false);

  const direction = settings.locale === "fa" ? "rtl" : "ltr";

  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.locale;
    root.dir = direction;
    root.dataset.theme = settings.theme;
    root.dataset.textSize = settings.textSize;
    root.dataset.contrast = settings.highContrast ? "high" : "normal";
    root.dataset.reducedMotion = settings.reduceMotion ? "true" : "false";
    root.dataset.font = settings.font;
    saveSettings(settings);
  }, [direction, settings]);

  useEffect(() => {
    if (wasAdvancedOpen.current && !advancedOpen) {
      advancedButtonRef.current?.focus();
    }

    wasAdvancedOpen.current = advancedOpen;
  }, [advancedOpen]);

  function updateSettings(patch: Partial<AppSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
  }

  function resetSettings() {
    setSettings((current) => ({ ...defaultSettings, locale: current.locale }));
  }

  function commitProjects(updater: (current: ProjectSummary[]) => ProjectSummary[]) {
    setProjects((current) => {
      const next = updater(current);
      saveProjects(next);
      return next;
    });
  }

  function handleInstallPlugin(rawText: string) {
    const result = installPluginText(rawText, plugins);
    if (result.ok) {
      setPlugins(result.plugins);
      saveInstalledPlugins(result.plugins);
    }
    return { ok: result.ok, errors: result.errors };
  }

  function handleRemovePlugin(pluginId: string) {
    const next = removeInstalledPlugin(plugins, pluginId);
    setPlugins(next);
    saveInstalledPlugins(next);
  }

  function updateLearningProgress(next: LearningProgress) {
    setLearningProgress(next);
    saveLearningProgress(next);
  }

  function updateOnboardingProgress(updater: (current: OnboardingProgress) => OnboardingProgress) {
    setOnboardingProgress((current) => {
      const next = updater(current);
      saveOnboardingProgress(next);
      return next;
    });
  }

  function handleOnboardingAdvance() {
    updateOnboardingProgress((current) => advanceOnboarding(current));
  }

  function handleOnboardingComplete() {
    updateOnboardingProgress((current) => completeOnboarding(current));
  }

  function handleOnboardingSkip() {
    updateOnboardingProgress((current) => skipOnboarding(current));
  }

  function handleStartTour(name: string) {
    const resumeId =
      onboardingProgress.active &&
      !onboardingProgress.completed &&
      !onboardingProgress.skipped &&
      onboardingProgress.projectId &&
      projects.some((project) => project.id === onboardingProgress.projectId)
        ? onboardingProgress.projectId
        : null;
    if (resumeId) {
      handleOpenProject(resumeId);
      return;
    }
    const tourName = name.trim();
    if (tourName.length === 0) {
      return;
    }
    const project = buildProject(tourName, { kind: "template", id: "welcome", name: tourName });
    updateOnboardingProgress(() => startOnboarding(project.id));
    setView({ name: "workspace", projectId: project.id, session: 0 });
  }

  function buildProject(name: string, source?: StarterSource): ProjectSummary {
    const now = new Date().toISOString();
    const project: ProjectSummary = {
      id: createProjectId(),
      name,
      sourceKind: source?.kind ?? "blank",
      sourceId: source?.id ?? null,
      createdAt: now,
      updatedAt: now,
    };

    const fromLibrary = source?.kind === "template" || source?.kind === "example";
    const workspace = fromLibrary ? templateWorkspaceState(source.id) : emptyWorkspaceState();
    const database = fromLibrary ? templateDatabase(source.id) : undefined;
    const miniApp = fromLibrary ? templateMiniApp(source.id) : undefined;
    saveProjectDocument(createProjectFile(project, workspace, [], now, database, [], miniApp));
    commitProjects((current) => upsertProject(current, project));
    return project;
  }

  function handleCreateProject(name: string, source?: StarterSource) {
    const project = buildProject(name, source);
    setView({ name: "workspace", projectId: project.id, session: 0 });
  }

  function handleUseStarter(source: StarterSource) {
    if (source.kind === "example") {
      const project = buildProject(source.name, source);
      setView({ name: "workspace", projectId: project.id, session: 0 });
      return;
    }
    setView({ name: "new", source });
  }

  function handleUseCommunityTemplate(pkg: TemplatePackage) {
    const now = new Date().toISOString();
    const project: ProjectSummary = {
      id: createProjectId(),
      name: pkg.name,
      sourceKind: "template",
      sourceId: pkg.id,
      createdAt: now,
      updatedAt: now,
    };
    const workspace = irToWorkspaceState(pkg.ir);
    saveProjectDocument(
      createProjectFile(project, workspace, [], now, pkg.ir.database, [], pkg.ir.miniApp),
    );
    commitProjects((current) => upsertProject(current, project));
    setView({ name: "workspace", projectId: project.id, session: 0 });
  }

  function handleStartLesson(lessonId: string, projectName: string) {
    const lesson = getLesson(lessonId);
    if (!lesson) {
      return;
    }
    const source: StarterSource = {
      kind: "template",
      id: lesson.templateId,
      name: projectName,
    };
    const project = buildProject(projectName, source);
    updateLearningProgress(startLessonProgress(learningProgress, lessonId, project.id, 0));
    setView({ name: "workspace", projectId: project.id, session: 0 });
  }

  function handleContinueLesson() {
    const activeId = learningProgress.activeProjectId;
    if (activeId && projects.some((project) => project.id === activeId)) {
      handleOpenProject(activeId);
      return;
    }
    setView({ name: "learn" });
  }

  function handleTutorialStep(stepIndex: number) {
    updateLearningProgress(setLessonStepProgress(learningProgress, stepIndex));
  }

  function handleTutorialComplete() {
    updateLearningProgress(completeLessonProgress(learningProgress));
    setView({ name: "learn" });
  }

  function handleTutorialPause() {
    setView({ name: "learn" });
  }

  function handleOpenProject(projectId: string) {
    const existing = projects.find((project) => project.id === projectId);

    if (!existing) {
      setView({ name: "recent" });
      return;
    }

    const updated: ProjectSummary = { ...existing, updatedAt: new Date().toISOString() };
    if (loadProjectDocument(projectId).status === "missing") {
      saveProjectDocument(createProjectFile(updated, emptyWorkspaceState()));
    }
    commitProjects((current) => upsertProject(current, updated));
    setView({ name: "workspace", projectId, session: 0 });
  }

  function handleProjectSaved(updated: ProjectSummary) {
    commitProjects((current) => upsertProject(current, updated));
  }

  function handleImportProject(file: BotForgeProjectFile) {
    const summary = fileToProjectSummary(file);
    saveProjectDocument(file);
    commitProjects((current) => upsertProject(current, summary));
    setView({
      name: "workspace",
      projectId: summary.id,
      session: Date.now(),
    });
  }

  function handleContinue() {
    const latest = projects[0];

    if (latest) {
      handleOpenProject(latest.id);
    } else {
      setView({ name: "recent" });
    }
  }

  return (
    <I18nProvider locale={settings.locale} persianNumerals={settings.persianNumerals}>
      <StudioFrame
        settings={settings}
        view={view}
        projects={projects}
        advancedOpen={advancedOpen}
        advancedButtonRef={advancedButtonRef}
        learningProgress={learningProgress}
        onboardingProgress={onboardingProgress}
        plugins={plugins}
        onInstallPlugin={handleInstallPlugin}
        onRemovePlugin={handleRemovePlugin}
        onStartLesson={handleStartLesson}
        onContinueLesson={handleContinueLesson}
        onStartTour={handleStartTour}
        onOnboardingAdvance={handleOnboardingAdvance}
        onOnboardingComplete={handleOnboardingComplete}
        onOnboardingSkip={handleOnboardingSkip}
        onTutorialStep={handleTutorialStep}
        onTutorialComplete={handleTutorialComplete}
        onTutorialPause={handleTutorialPause}
        onUpdateSettings={updateSettings}
        onOpenAdvanced={() => setAdvancedOpen(true)}
        onCloseAdvanced={() => setAdvancedOpen(false)}
        onResetSettings={resetSettings}
        onHome={() => setView({ name: "home" })}
        onNewProject={() => setView({ name: "new" })}
        onTemplates={() => setView({ name: "templates" })}
        onCommunity={() => setView({ name: "community" })}
        onUseCommunityTemplate={handleUseCommunityTemplate}
        onExamples={() => setView({ name: "examples" })}
        onLearn={() => setView({ name: "learn" })}
        onContinue={handleContinue}
        onUseStarter={handleUseStarter}
        onCreateProject={handleCreateProject}
        onOpenProject={handleOpenProject}
        onProjectSaved={handleProjectSaved}
        onImportProject={handleImportProject}
      />
    </I18nProvider>
  );
}
