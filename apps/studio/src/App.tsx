import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from "react";

import { AdvancedPanel } from "./components/AdvancedPanel";
import { BackupCenterDialog } from "./components/BackupCenterDialog";
import { isBackupDue, loadBackupSchedule, runScheduledBackup } from "./backup/backup";
import { Header } from "./components/Header";
import { MascotHost } from "./components/Mascot";
import { HomeView } from "./components/HomeView";
import { NewProjectView } from "./components/NewProjectView";
import { RecentView } from "./components/RecentView";
import { TemplatesView } from "./components/TemplatesView";
import { WorkspaceTabs } from "./components/WorkspaceTabs";
import { EditorView } from "./editor/EditorView";
import { lazyPanelFallbackLabel, scheduleIdleTask } from "./v4/performance";

const communityLoader = () =>
  import("./components/CommunityView").then((module) => ({ default: module.CommunityView }));
const examplesLoader = () =>
  import("./components/ExamplesView").then((module) => ({ default: module.ExamplesView }));
const learnLoader = () =>
  import("./components/LearnView").then((module) => ({ default: module.LearnView }));
const commandPaletteLoader = () =>
  import("./components/CommandPalette").then((module) => ({ default: module.CommandPalette }));
const CommunityView = lazy(communityLoader);
const ExamplesView = lazy(examplesLoader);
const LearnView = lazy(learnLoader);
const CommandPalette = lazy(commandPaletteLoader);
// Start fetching secondary views after the first paint; they stay out of the entry chunk.
if (typeof window !== "undefined") {
  scheduleIdleTask(() => {
    void communityLoader();
    void examplesLoader();
    void learnLoader();
  });
}
import { I18nProvider, isRtlLocale, useI18n } from "./i18n";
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
import {
  clearActiveTourProgress,
  completeTourProgress,
  loadQuestProgress,
  saveQuestProgress,
  setTourStepProgress,
  startTourProgress,
  type QuestProgress,
} from "./learning/quest-progress";
import {
  getGalleryItem,
  getQuestDefinition,
  localizedText,
  parseTourProgressId,
  resolveTour,
} from "./learning/tutorial-model";
import type { PluginManifest, PluginTutorialPack } from "@botforge/blocks";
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
import { getQuestChain, loadChainProgress, startChain } from "./v5/living-tutorials";
import {
  addWorkspaceTab,
  loadWorkspaceTabs,
  nextActiveTabAfterClose,
  removeWorkspaceTab,
  saveWorkspaceTabs,
} from "./workspace/tabs";
import {
  irToWorkspaceState,
  isTemplateId,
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
  questProgress: QuestProgress;
  openTabs: string[];
  plugins: readonly PluginManifest[];
  onInstallPlugin: (rawText: string) => { ok: boolean; errors: string[] };
  onRemovePlugin: (pluginId: string) => void;
  onStartLesson: (lessonId: string, projectName: string) => void;
  onContinueLesson: () => void;
  onStartQuest: (questId: string) => void;
  onContinueQuest: () => void;
  onStartPluginPack: (pack: PluginTutorialPack, projectName: string) => void;
  onStartQuestChain: (chainId: string) => void;
  onSwitchTab: (projectId: string) => void;
  onCloseTab: (projectId: string) => void;
  onTourStep: (stepIndex: number) => void;
  onTourComplete: () => void;
  onTourSkip: () => void;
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
  openBackup: () => void;
  onHome: () => void;
  onNewProject: () => void;
  onOpenSearch: () => void;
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
  questProgress,
  openTabs,
  plugins,
  onInstallPlugin,
  onRemovePlugin,
  onStartLesson,
  onContinueLesson,
  onStartQuest,
  onContinueQuest,
  onStartPluginPack,
  onStartQuestChain,
  onSwitchTab,
  onCloseTab,
  onTourStep,
  onTourComplete,
  onTourSkip,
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
  openBackup,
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
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function handlePaletteKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((current) => !current);
      }
    }
    document.addEventListener("keydown", handlePaletteKey);
    return () => document.removeEventListener("keydown", handlePaletteKey);
  }, []);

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

  const isEditing = view.name === "workspace" && Boolean(activeProject);

  return (
    <div className={`app${isEditing ? " app-editor" : ""}`} dir={dir}>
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
        onOpenSearch={() => setPaletteOpen(true)}
      />

      <main id="main-content" className="app-main" tabIndex={-1} dir={dir}>
        <Suspense
          fallback={
            <p role="status" className="panel">
              {lazyPanelFallbackLabel(settings.locale)}
            </p>
          }
        >
          {view.name === "home" ? (
            <HomeView
              projects={projects}
              onboardingProgress={onboardingProgress}
              onStartTour={onStartTour}
              onNewProject={onNewProject}
              onOpenSearch={() => setPaletteOpen(true)}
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
              onCreate={(name, source) => onCreateProject(name, source ?? view.source)}
              onImportTemplate={onUseCommunityTemplate}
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
              questProgress={questProgress}
              onUse={(source) => onUseStarter({ ...source, kind: "example" })}
            />
          ) : null}

          {view.name === "learn" ? (
            <LearnView
              onBack={onHome}
              progress={learningProgress}
              questProgress={questProgress}
              plugins={plugins}
              onStartLesson={onStartLesson}
              onContinueLesson={onContinueLesson}
              onStartQuest={onStartQuest}
              onContinueQuest={onContinueQuest}
              onStartPluginPack={onStartPluginPack}
              onStartQuestChain={onStartQuestChain}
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
            <WorkspaceTabs
              projects={projects}
              openIds={openTabs}
              activeId={activeProject.id}
              onSwitchTab={onSwitchTab}
              onCloseTab={onCloseTab}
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
              questProgress={questProgress}
              onTourStep={onTourStep}
              onTourComplete={onTourComplete}
              onTourSkip={onTourSkip}
              onBackHome={onHome}
              onProjectSaved={onProjectSaved}
              onImportProject={onImportProject}
              theme={settings.theme}
              onOpenAdvanced={onOpenAdvanced}
              onToggleLanguage={() =>
                onUpdateSettings({ locale: settings.locale === "en" ? "fa" : "en" })
              }
              onToggleTheme={() =>
                onUpdateSettings({ theme: settings.theme === "light" ? "dark" : "light" })
              }
            />
          ) : null}
        </Suspense>
      </main>
      {paletteOpen ? (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            settings={settings}
            projects={projects}
            onNewProject={onNewProject}
            onTemplates={onTemplates}
            onExamples={onExamples}
            onLearn={onLearn}
            onStartTour={onStartTour}
            onOpenAdvanced={onOpenAdvanced}
            onUpdateSettings={onUpdateSettings}
            onStartLesson={onStartLesson}
            onOpenProject={onOpenProject}
          />
        </Suspense>
      ) : null}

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
          onOpenBackup={openBackup}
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
  const [backupOpen, setBackupOpen] = useState(false);
  const [learningProgress, setLearningProgress] = useState<LearningProgress>(() =>
    loadLearningProgress(),
  );
  const [onboardingProgress, setOnboardingProgress] = useState<OnboardingProgress>(() =>
    loadOnboardingProgress(),
  );
  const [questProgress, setQuestProgress] = useState<QuestProgress>(() => loadQuestProgress());
  const [openTabs, setOpenTabs] = useState<string[]>(() => loadWorkspaceTabs(loadProjects()));
  const [plugins, setPlugins] = useState<PluginManifest[]>(() => loadInstalledPlugins().plugins);
  const advancedButtonRef = useRef<HTMLButtonElement>(null);
  const wasAdvancedOpen = useRef(false);

  const direction = isRtlLocale(settings.locale) ? "rtl" : "ltr";

  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.locale;
    root.dir = direction;
    root.dataset.theme = settings.theme;
    root.dataset.textSize = settings.textSize;
    root.dataset.contrast = settings.highContrast ? "high" : "normal";
    root.dataset.motion = settings.motion;
    root.dataset.reducedMotion =
      settings.motion !== "on" || settings.reduceMotion ? "true" : "false";
    root.dataset.blockPalette = settings.blockPalette;
    root.dataset.font = settings.font;
    saveSettings(settings);
  }, [direction, settings]);

  useEffect(() => {
    saveWorkspaceTabs(openTabs);
  }, [openTabs]);

  useEffect(() => {
    const refreshProjects = () => setProjects(loadProjects());
    window.addEventListener("botforge:projects-restored", refreshProjects);
    return () => window.removeEventListener("botforge:projects-restored", refreshProjects);
  }, []);

  useEffect(() => {
    return scheduleIdleTask(() => {
      const schedule = loadBackupSchedule();
      if (isBackupDue(schedule)) {
        void runScheduledBackup().catch(() => undefined);
      }
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const variables: Record<string, string> = {
      background: "--color-bg",
      surface: "--color-surface",
      surfaceSoft: "--color-surface-soft",
      text: "--color-text",
      muted: "--color-muted",
      primary: "--color-primary",
      primaryStrong: "--color-primary-strong",
      onPrimary: "--color-on-primary",
      accent: "--color-accent",
      onAccent: "--color-on-accent",
      border: "--color-border",
      focus: "--color-focus",
    };
    for (const variable of Object.values(variables)) {
      root.style.removeProperty(variable);
    }
    const selectedTheme = settings.highContrast
      ? undefined
      : plugins
          .flatMap((plugin) => plugin.themes ?? [])
          .find((theme) => theme.id === settings.pluginTheme);
    if (selectedTheme) {
      root.dataset.pluginTheme = selectedTheme.id;
      for (const [key, variable] of Object.entries(variables)) {
        const color = selectedTheme.palette[key as keyof typeof selectedTheme.palette];
        if (color) {
          root.style.setProperty(variable, color);
        }
      }
    } else {
      delete root.dataset.pluginTheme;
    }
  }, [settings.pluginTheme, settings.highContrast, plugins]);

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
    if (
      settings.pluginTheme &&
      !next.some((plugin) =>
        (plugin.themes ?? []).some((theme) => theme.id === settings.pluginTheme),
      )
    ) {
      updateSettings({ pluginTheme: "" });
    }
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

  function updateQuestProgress(updater: (current: QuestProgress) => QuestProgress) {
    setQuestProgress((current) => {
      const next = updater(current);
      saveQuestProgress(next);
      return next;
    });
  }

  function rememberTab(projectId: string) {
    setOpenTabs((current) => addWorkspaceTab(current, projectId));
  }

  function handleSwitchTab(projectId: string) {
    if (projects.some((project) => project.id === projectId)) {
      setView({ name: "workspace", projectId, session: 0 });
    }
  }

  function handleCloseTab(projectId: string) {
    const activeId = view.name === "workspace" ? view.projectId : null;
    const nextActive = nextActiveTabAfterClose(openTabs, projectId, activeId);
    const remaining = removeWorkspaceTab(openTabs, projectId);
    setOpenTabs(remaining);
    saveWorkspaceTabs(remaining);
    if (activeId === projectId) {
      if (nextActive && projects.some((project) => project.id === nextActive)) {
        setView({ name: "workspace", projectId: nextActive, session: 0 });
      } else {
        setView({ name: "home" });
      }
    }
  }

  function pauseActiveLesson() {
    if (learningProgress.activeLessonId) {
      updateLearningProgress({
        ...learningProgress,
        activeLessonId: null,
        activeStepIndex: 0,
        activeProjectId: null,
      });
    }
  }

  function handleStartQuest(questId: string) {
    const quest = getQuestDefinition(questId);
    if (!quest) {
      return;
    }
    pauseActiveLesson();
    const name = localizedText(quest.title, settings.locale);
    const source: StarterSource | undefined = quest.templateId
      ? { kind: "template", id: quest.templateId, name }
      : undefined;
    const project = buildProject(name, source);
    rememberTab(project.id);
    updateQuestProgress((current) => startTourProgress(current, "quest", quest.id, project.id, 0));
    setView({ name: "workspace", projectId: project.id, session: 0 });
  }

  function handleContinueQuest() {
    const activeId = questProgress.activeProjectId;
    if (activeId && projects.some((project) => project.id === activeId)) {
      handleOpenProject(activeId);
      return;
    }
    setView({ name: "learn" });
  }

  function handleStartQuestChain(chainId: string) {
    const chain = getQuestChain(chainId);
    if (!chain) return;
    const saved = loadChainProgress()[chainId];
    if (saved && projects.some((project) => project.id === saved.projectId)) {
      handleOpenProject(saved.projectId);
      return;
    }
    const name = chain.title[settings.locale === "fa" ? "fa" : "en"];
    const source: StarterSource = { kind: "template", id: chain.templateId, name };
    const project = buildProject(name, source);
    startChain(chainId, project.id);
    rememberTab(project.id);
    setView({ name: "workspace", projectId: project.id, session: 0 });
  }

  function handleStartPluginPack(pack: PluginTutorialPack, projectName: string) {
    pauseActiveLesson();
    const source: StarterSource | undefined =
      pack.templateId && isTemplateId(pack.templateId)
        ? { kind: "template", id: pack.templateId, name: projectName }
        : undefined;
    const project = buildProject(projectName, source);
    rememberTab(project.id);
    setView({ name: "workspace", projectId: project.id, session: 0 });
  }

  function handleTourStep(stepIndex: number) {
    updateQuestProgress((current) => setTourStepProgress(current, stepIndex));
  }

  function handleTourComplete() {
    const parsed = parseTourProgressId(questProgress.activeTourId);
    updateQuestProgress((current) => {
      const active = parseTourProgressId(current.activeTourId);
      if (!active) {
        return current;
      }
      const tour = resolveTour(active.kind, active.id, settings.locale);
      return tour ? completeTourProgress(current, tour) : clearActiveTourProgress(current);
    });
    if (parsed?.kind === "gallery") {
      setView({ name: "examples" });
    } else if (parsed?.kind === "quest") {
      setView({ name: "learn" });
    }
  }

  function handleTourSkip() {
    const parsed = parseTourProgressId(questProgress.activeTourId);
    updateQuestProgress((current) => clearActiveTourProgress(current));
    if (parsed?.kind === "gallery") {
      setView({ name: "examples" });
    } else if (parsed?.kind === "quest") {
      setView({ name: "learn" });
    }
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
    rememberTab(project.id);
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
    rememberTab(project.id);
    setView({ name: "workspace", projectId: project.id, session: 0 });
  }

  function handleUseStarter(source: StarterSource) {
    if (source.kind === "example") {
      pauseActiveLesson();
      const project = buildProject(source.name, source);
      rememberTab(project.id);
      const galleryItem = getGalleryItem(source.id);
      if (galleryItem) {
        updateQuestProgress((current) =>
          startTourProgress(current, "gallery", galleryItem.id, project.id, 0),
        );
      }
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
    rememberTab(project.id);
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
    rememberTab(project.id);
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
    rememberTab(projectId);
    setView({ name: "workspace", projectId, session: 0 });
  }

  function handleProjectSaved(updated: ProjectSummary) {
    commitProjects((current) => upsertProject(current, updated));
  }

  function handleImportProject(file: BotForgeProjectFile) {
    const summary = fileToProjectSummary(file);
    saveProjectDocument(file);
    commitProjects((current) => upsertProject(current, summary));
    rememberTab(summary.id);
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
    <I18nProvider
      locale={settings.locale}
      persianNumerals={settings.persianNumerals}
      calendar={settings.calendar}
    >
      <StudioFrame
        settings={settings}
        view={view}
        projects={projects}
        advancedOpen={advancedOpen}
        advancedButtonRef={advancedButtonRef}
        learningProgress={learningProgress}
        onboardingProgress={onboardingProgress}
        questProgress={questProgress}
        openTabs={openTabs}
        plugins={plugins}
        onInstallPlugin={handleInstallPlugin}
        onRemovePlugin={handleRemovePlugin}
        onStartLesson={handleStartLesson}
        onContinueLesson={handleContinueLesson}
        onStartQuest={handleStartQuest}
        onContinueQuest={handleContinueQuest}
        onStartPluginPack={handleStartPluginPack}
        onStartQuestChain={handleStartQuestChain}
        onSwitchTab={handleSwitchTab}
        onCloseTab={handleCloseTab}
        onTourStep={handleTourStep}
        onTourComplete={handleTourComplete}
        onTourSkip={handleTourSkip}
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
        openBackup={() => {
          setAdvancedOpen(false);
          setBackupOpen(true);
        }}
        onHome={() => setView({ name: "home" })}
        onNewProject={() => setView({ name: "new" })}
        onOpenSearch={() => undefined}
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
      {backupOpen ? (
        <BackupCenterDialog onClose={() => setBackupOpen(false)} onRestored={() => undefined} />
      ) : null}
    </I18nProvider>
  );
}
