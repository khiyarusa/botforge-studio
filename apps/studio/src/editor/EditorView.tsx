import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { PositionedMinimap } from "@blockly/workspace-minimap";
import {
  CORE_BLOCKS,
  getBlockDefinition,
  searchBlocks,
  type ConnectionProblem,
  type PluginManifest,
} from "@botforge/blocks";
import { Icon, type IconName } from "@botforge/ui";
import type * as BlocklyTypes from "blockly/core";

import { interpolate, isRtlLocale, useI18n, type Messages } from "../i18n";
import { blocklyStateToIr } from "../ir/from-blockly";
import type { ProjectIr, ProjectDatabase, ProjectMiniApp, ValidationReport } from "../ir/types";
import { DatabaseDesigner } from "../database/DatabaseDesigner";
import { validateIr, validateIrWithCore } from "../ir/validate";
import {
  ProjectFileError,
  createProjectFile,
  downloadProjectFile,
  emptyWorkspaceState,
  loadProjectDocument,
  parseProjectFile,
  readFileText,
  restoreProjectBackup,
  sanitizeFileName,
  saveProjectDocument,
  type BotForgeProjectFile,
  type ProjectFileErrorCode,
} from "../project-file";
import type { ProjectScenario } from "../simulator/scenario";
import { ExportDialog } from "../export/ExportDialog";
import { CopilotDialog } from "../components/CopilotDialog";
import { ExplainDialog } from "../components/ExplainDialog";
import { HistoryDialog } from "../components/HistoryDialog";
import { DeployDialog } from "../components/DeployDialog";
import { MiniAppDialog } from "../components/MiniAppDialog";
import { ErrorNotice } from "../components/ErrorNotice";
import { LessonCoach } from "../components/LessonCoach";
import { FirstTenMinutes } from "../components/FirstTenMinutes";
import { QuestCoach } from "../components/QuestCoach";
import { LibraryDialog } from "../components/LibraryDialog";
import { StateMachineDesigner } from "../components/StateMachineDesigner";
import { ValidationToolboxDialog } from "../components/ValidationToolboxDialog";
import { BackupCenterDialog } from "../components/BackupCenterDialog";
import { BotProfilesDialog } from "../components/BotProfilesDialog";
import { AnalyticsDashboardDialog } from "../components/AnalyticsDashboardDialog";
import { KeyboardCanvasPanel } from "../components/KeyboardCanvasPanel";
import { AiMemoryDialog } from "../components/AiMemoryDialog";
import { ShopBuilderDialog } from "../components/ShopBuilderDialog";
import { ChannelOpsDialog } from "../components/ChannelOpsDialog";
import { FleetDialog } from "../components/FleetDialog";
import { addSnapshot } from "../collab/history";
import { downloadBugBundle } from "../errors/crash-reports";
import { irToWorkspaceState, templateIr } from "../templates";
import { getLesson, getLessonText } from "../learning/lessons";
import { expandPluginMacros } from "../packs/macro";
import { pluginDefinitions, pluginSignature, withPluginMessages } from "../packs/registry";
import type { ProjectSummary } from "../projects";
import type { OnboardingProgress } from "../onboarding/onboarding";
import type { QuestProgress } from "../learning/quest-progress";
import {
  parseTourProgressId,
  resolveTour,
  type TutorialStepDefinition,
} from "../learning/tutorial-model";
import {
  buildDiagnosticHint,
  clearContextualHint,
  localizedSocket,
  offerContextualHint,
  type HintActionPlan,
} from "../errors/contextual-hints";
import type { AppSettings } from "../settings";
import { Blockly, setBlocklyLocale } from "./blockly-runtime";
import {
  applyMagneticAlignment,
  flashBlockConnection,
  tuneBlocklyMagnets,
  updateBlockCulling,
} from "./canvas-feel";
import { searchExistingBlocks } from "./existing-search";
import {
  ContextHelpCard,
  InspectorPanel,
  PaletteExtras,
  PanelPinButton,
  PanelResizeHandle,
  TutorialTipCard,
} from "../v6/V6Panels";
import {
  loadPanelState,
  reducePanel,
  savePanelState,
  type PanelAction,
  type PanelId,
} from "../v6/panel-state";
import { loadBlockSearchState, recordRecentBlock, toggleFavoriteBlock } from "../v5/block-intent";
import {
  MOTION_DURATIONS,
  motionActive,
  osPrefersReducedMotion,
  playMotionClass,
} from "../v6/motion";
import { converterForIssue } from "../v5/socket-converters";
import {
  addBlockLibrary,
  captureBlockState,
  insertLibraryIntoWorkspace,
  loadBlockLibraries,
  removeBlockLibrary,
  saveBlockLibraries,
  type BlockLibrary,
} from "../workspace/libraries";
import { playGentleSound, type GentleSound } from "./sound";
import {
  BLOCKLY_GRID_SPACING,
  buildBotForgeTheme,
  buildToolbox,
  registerBotForgeBlocks,
  registerPluginBlocks,
  setBlocklyBlockMessages,
} from "./blockly-setup";
import { BotForgeConnectionChecker } from "./connection-checker";
import { observeTextRelayout } from "./text-relayout";
import { describeConnectionIssue } from "./connection-messages";
import { ScenarioPanel } from "./ScenarioPanel";
import { createStateMachine, type StateMachineDefinition } from "../statemachine/model";
import { SimulatorPanel } from "./SimulatorPanel";
import { ValidationPanel } from "./ValidationPanel";
import {
  addBlockAtViewportCenter,
  addStarterBlock,
  duplicateSelectedBlock,
  expandSelected,
  groupAndCollapseSelected,
  redo,
  tidyUp,
  undo,
  zoomIn,
  zoomOut,
  zoomToFit,
} from "./workspace-actions";

const SAVE_DEBOUNCE_MS = 320;
const TOAST_DURATION_MS = 4000;
const DEFAULT_WELCOME_MENU_TEXT = (() => {
  const block = templateIr("welcome")?.blocks.find((candidate) => candidate.id === "txt-menu");
  return typeof block?.fields?.value === "string" ? block.fields.value : "";
})();
const SOUND_THROTTLE_MS = 110;

const PERSISTABLE_EVENT_TYPES = new Set<string>([
  Blockly.Events.BLOCK_CREATE,
  Blockly.Events.BLOCK_DELETE,
  Blockly.Events.BLOCK_CHANGE,
  Blockly.Events.BLOCK_MOVE,
  Blockly.Events.BLOCK_FIELD_INTERMEDIATE_CHANGE,
  Blockly.Events.VAR_CREATE,
  Blockly.Events.VAR_DELETE,
  Blockly.Events.VAR_RENAME,
  Blockly.Events.COMMENT_CREATE,
  Blockly.Events.COMMENT_DELETE,
  Blockly.Events.COMMENT_CHANGE,
  Blockly.Events.COMMENT_MOVE,
]);

type SaveStatus = "saved" | "saving" | "unsaved";

export interface TutorialController {
  lessonId: string;
  stepIndex: number;
  onStep: (stepIndex: number) => void;
  onComplete: () => void;
  onPause: () => void;
}

interface EditorViewProps {
  project: ProjectSummary;
  settings: AppSettings;
  plugins?: readonly PluginManifest[];
  tutorial?: TutorialController;
  onboardingProgress?: OnboardingProgress;
  onOnboardingAdvance?: () => void;
  onOnboardingComplete?: () => void;
  onOnboardingSkip?: () => void;
  questProgress?: QuestProgress;
  onTourStep?: (stepIndex: number) => void;
  onTourComplete?: () => void;
  onTourSkip?: () => void;
  onBackHome: () => void;
  onProjectSaved: (project: ProjectSummary) => void;
  onImportProject: (file: BotForgeProjectFile) => void;
  theme?: string;
  onOpenAdvanced?: () => void;
  onToggleLanguage?: () => void;
  onToggleTheme?: () => void;
}

interface BlockSearchLocale {
  name: string;
  description: string;
}

function persistableState(workspace: BlocklyTypes.Workspace): Record<string, unknown> | null {
  try {
    return Blockly.serialization.workspaces.save(workspace) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function EditorView({
  project,
  settings,
  plugins = [],
  tutorial,
  onboardingProgress,
  onOnboardingAdvance,
  onOnboardingComplete,
  onOnboardingSkip,
  questProgress,
  onTourStep,
  onTourComplete,
  onTourSkip,
  onBackHome,
  onProjectSaved,
  onImportProject,
  theme,
  onOpenAdvanced,
  onToggleLanguage,
  onToggleTheme,
}: EditorViewProps) {
  const { t, locale, number } = useI18n();
  const pluginDefs = useMemo(() => pluginDefinitions(plugins), [plugins]);
  const pluginKey = useMemo(() => pluginSignature(plugins), [plugins]);
  const localizedMessages = useMemo(
    () => withPluginMessages(t, plugins, locale),
    [t, plugins, locale],
  );
  const [blockCount, setBlockCount] = useState(0);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [connectionIssue, setConnectionIssue] = useState<ConnectionProblem | null>(null);
  const [fileError, setFileError] = useState<{ code: ProjectFileErrorCode | "read" } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [panelState, setPanelState] = useState(() => loadPanelState(project.id));
  const [hoveredBlockType, setHoveredBlockType] = useState<string | null>(null);
  const [blockSearchState, setBlockSearchState] = useState(() => loadBlockSearchState());
  const [inspectorTick, setInspectorTick] = useState(0);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(project.name);
  const [simulateRequest, setSimulateRequest] = useState({ signal: 0, command: "/start" });
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraries, setLibraries] = useState<BlockLibrary[]>(() => loadBlockLibraries());
  const [ir, setIr] = useState<ProjectIr>(() =>
    blocklyStateToIr(emptyWorkspaceState(), { id: project.id, name: project.name }),
  );
  const [scenarios, setScenarios] = useState<ProjectScenario[]>([]);
  const [stateMachine, setStateMachine] = useState<StateMachineDefinition>(() =>
    createStateMachine(),
  );
  const [stateMachineOpen, setStateMachineOpen] = useState(false);
  const [validationToolsOpen, setValidationToolsOpen] = useState(false);
  const [botProfilesOpen, setBotProfilesOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [keyboardCanvasOpen, setKeyboardCanvasOpen] = useState(false);
  const [aiMemoryOpen, setAiMemoryOpen] = useState(false);
  const [shopBuilderOpen, setShopBuilderOpen] = useState(false);
  const [channelOpsOpen, setChannelOpsOpen] = useState(false);
  const [fleetOpen, setFleetOpen] = useState(false);
  const [editorAnnouncement, setEditorAnnouncement] = useState("");
  const [backupOpen, setBackupOpen] = useState(false);
  const [validationReport, setValidationReport] = useState<ValidationReport | null>(null);
  const [analysisChecking, setAnalysisChecking] = useState(true);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [migrationNotice, setMigrationNotice] = useState<{ backupKey: string } | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [databaseOpen, setDatabaseOpen] = useState(false);
  const [database, setDatabase] = useState<ProjectDatabase | undefined>(undefined);
  const [dangerousPrompt, setDangerousPrompt] = useState<{
    blockId: string;
    type: string;
  } | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedBlocklyType, setSelectedBlocklyType] = useState<string | null>(null);
  const [explainedBlock, setExplainedBlock] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [miniAppOpen, setMiniAppOpen] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const [miniApp, setMiniApp] = useState<ProjectMiniApp | undefined>(undefined);

  const hostRef = useRef<HTMLDivElement>(null);
  const runButtonRef = useRef<HTMLButtonElement>(null);
  const prevRunReadyRef = useRef(false);
  const sparkCancelsRef = useRef<Array<() => void>>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportButtonRef = useRef<HTMLButtonElement>(null);
  const wasExportOpenRef = useRef(false);
  const workspaceRef = useRef<BlocklyTypes.WorkspaceSvg | null>(null);
  const minimapRef = useRef<PositionedMinimap | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const suppressNextSaveRef = useRef(false);
  const projectRef = useRef(project);
  const settingsRef = useRef(settings);
  const messagesRef = useRef<Messages>(t);
  const onSavedRef = useRef(onProjectSaved);
  const onImportRef = useRef(onImportProject);
  const persistRef = useRef<(notify: boolean) => void>(() => undefined);
  const analysisTimerRef = useRef<number | null>(null);
  const analysisRequestRef = useRef(0);
  const scenariosRef = useRef<ProjectScenario[]>(scenarios);
  const stateMachineRef = useRef<StateMachineDefinition>(stateMachine);
  const irRef = useRef<ProjectIr>(ir);
  const refreshAnalysisRef = useRef<() => void>(() => undefined);
  const schedulePersistRef = useRef<() => void>(() => undefined);
  const allowedBlockIdsRef = useRef<Set<string>>(new Set());
  const databaseRef = useRef<ProjectDatabase | undefined>(undefined);
  const miniAppRef = useRef<ProjectMiniApp | undefined>(undefined);
  const pluginsRef = useRef<readonly PluginManifest[]>(plugins);
  const pluginDefsRef = useRef(pluginDefs);
  const blockMessagesRef = useRef<Messages>(localizedMessages);
  const brokenOnboardingTextRef = useRef<{ blockId: string; value: string } | null>(null);
  const lastSoundAtRef = useRef(0);
  const playSoundRef = useRef<(kind: GentleSound) => void>(() => undefined);
  const lastHintKeyRef = useRef("");
  const executeHintPlanRef = useRef<(plan: HintActionPlan) => void>(() => undefined);
  const scheduleCullingRef = useRef<(keepIds?: string[]) => void>(() => undefined);

  projectRef.current = project;
  settingsRef.current = settings;
  messagesRef.current = t;
  onSavedRef.current = onProjectSaved;
  onImportRef.current = onImportProject;
  scenariosRef.current = scenarios;
  irRef.current = ir;
  databaseRef.current = database;
  miniAppRef.current = miniApp;
  pluginsRef.current = plugins;
  pluginDefsRef.current = pluginDefs;
  blockMessagesRef.current = localizedMessages;
  playSoundRef.current = (kind: GentleSound) => {
    if (!settingsRef.current.gentleSounds || settingsRef.current.reduceMotion) {
      return;
    }
    const now = performance.now();
    if (now - lastSoundAtRef.current < SOUND_THROTTLE_MS) {
      return;
    }
    lastSoundAtRef.current = now;
    playGentleSound(kind, true);
  };

  function motionAllowed() {
    return motionActive(settingsRef.current.motion, osPrefersReducedMotion());
  }

  persistRef.current = (notify: boolean) => {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }

    const state = persistableState(workspace);
    if (!state) {
      if (notify) {
        setSaveStatus("unsaved");
      }
      return;
    }

    const now = new Date().toISOString();
    const updatedProject: ProjectSummary = { ...projectRef.current, updatedAt: now };
    const file = createProjectFile(
      updatedProject,
      state,
      scenariosRef.current,
      now,
      databaseRef.current,
      pluginsRef.current,
      miniAppRef.current,
      stateMachineRef.current,
    );
    const saved = saveProjectDocument(file);
    if (saved) {
      addSnapshot(projectRef.current.id, {
        label: messagesRef.current.collab.autoLabel,
        ir: file.ir,
        workspace: state,
      });
    }

    if (!saved) {
      if (notify) {
        setSaveStatus("unsaved");
      }
      return;
    }

    projectRef.current = updatedProject;
    if (notify) {
      onSavedRef.current(updatedProject);
      setSaveStatus("saved");
    }
  };

  function resolveCurrentIr(): ProjectIr {
    const workspace = workspaceRef.current;
    let nextIr = irRef.current;
    if (workspace) {
      const state = persistableState(workspace);
      if (state) {
        nextIr = blocklyStateToIr(state, {
          id: projectRef.current.id,
          name: projectRef.current.name,
        });
      }
    }
    const expandedIr = expandPluginMacros(nextIr, pluginsRef.current);
    const withDatabase = databaseRef.current
      ? { ...expandedIr, database: databaseRef.current }
      : expandedIr;
    return miniAppRef.current
      ? {
          ...withDatabase,
          miniApp: JSON.parse(JSON.stringify(miniAppRef.current)) as ProjectMiniApp,
        }
      : withDatabase;
  }

  refreshAnalysisRef.current = () => {
    const nextIr = resolveCurrentIr();
    irRef.current = nextIr;
    setIr(nextIr);
    const requestId = ++analysisRequestRef.current;
    setAnalysisChecking(true);
    void validateIrWithCore(nextIr)
      .then((report) => {
        if (requestId === analysisRequestRef.current) {
          setValidationReport(report);
          setAnalysisChecking(false);
        }
      })
      .catch(() => {
        if (requestId === analysisRequestRef.current) {
          setValidationReport(validateIr(nextIr));
          setAnalysisChecking(false);
        }
      });
  };

  schedulePersistRef.current = () => {
    setSaveStatus("saving");
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      persistRef.current(true);
    }, SAVE_DEBOUNCE_MS);
  };

  // Inject the Blockly workspace. Locale and the power-tools toggle remount it
  // so RTL/toolbox labels and the minimap stay correct; the saved document is
  // restored in place.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }

    setBlocklyBlockMessages(blockMessagesRef.current);
    setBlocklyLocale(locale);
    registerBotForgeBlocks();
    registerPluginBlocks(pluginDefsRef.current, blockMessagesRef.current);

    const loadResult = loadProjectDocument(projectRef.current.id);
    let initialState: Record<string, unknown> = emptyWorkspaceState();

    if (loadResult.status === "ok") {
      initialState = loadResult.file.editor.workspace;
      const loadedDatabase = loadResult.file.ir.database;
      setDatabase(loadedDatabase);
      databaseRef.current = loadedDatabase;
      const loadedMiniApp = loadResult.file.ir.miniApp;
      setMiniApp(loadedMiniApp);
      miniAppRef.current = loadedMiniApp;
      const loadedScenarios = loadResult.file.tests.scenarios;
      setScenarios(loadedScenarios);
      scenariosRef.current = loadedScenarios;
      const loadedMachine = loadResult.file.stateMachine ?? createStateMachine();
      setStateMachine(loadedMachine);
      stateMachineRef.current = loadedMachine;
      setRecoveryNotice(loadResult.recoveredFromJournal === true);
      setMigrationNotice(
        loadResult.migratedFrom !== undefined && loadResult.backupKey
          ? { backupKey: loadResult.backupKey }
          : null,
      );
      setFileError(null);
    } else if (loadResult.status === "invalid") {
      setDatabase(undefined);
      databaseRef.current = undefined;
      setMiniApp(undefined);
      miniAppRef.current = undefined;
      setScenarios([]);
      scenariosRef.current = [];
      const freshMachine = createStateMachine();
      setStateMachine(freshMachine);
      stateMachineRef.current = freshMachine;
      setMigrationNotice(null);
      setRecoveryNotice(false);
      setFileError({ code: loadResult.code });
      setSaveStatus("unsaved");
    } else {
      setDatabase(undefined);
      databaseRef.current = undefined;
      setMiniApp(undefined);
      miniAppRef.current = undefined;
      setScenarios([]);
      scenariosRef.current = [];
      const freshMachine = createStateMachine();
      setStateMachine(freshMachine);
      stateMachineRef.current = freshMachine;
      setMigrationNotice(null);
      setRecoveryNotice(false);
      setFileError(null);
    }

    host.innerHTML = "";
    const isRtl = isRtlLocale(locale);
    tuneBlocklyMagnets();

    let workspace: BlocklyTypes.WorkspaceSvg;
    try {
      workspace = Blockly.inject(host, {
        toolbox: buildToolbox(
          blockMessagesRef.current,
          pluginDefsRef.current,
          settingsRef.current.blockPalette === "colorblind",
        ),
        renderer: "zelos",
        theme: buildBotForgeTheme(settingsRef.current, locale),
        rtl: isRtl,
        toolboxPosition: (isRtl
          ? Blockly.TOOLBOX_AT_RIGHT
          : Blockly.TOOLBOX_AT_LEFT) as unknown as string,
        sounds: false,
        trashcan: true,
        grid: {
          spacing: BLOCKLY_GRID_SPACING,
          length: 3,
          colour: settingsRef.current.theme === "dark" ? "#3b3157" : "#eadfd7",
          snap: true,
        },
        zoom: {
          controls: false,
          wheel: true,
          startScale: 0.85,
          maxScale: 1.5,
          minScale: 0.35,
          scaleSpeed: 1.1,
        },
        move: {
          scrollbars: true,
          drag: true,
          wheel: true,
        },
      });
    } catch {
      setFileError({ code: "invalid-fields" });
      return;
    }

    workspaceRef.current = workspace;
    const checker = new BotForgeConnectionChecker();
    workspace.connectionChecker = checker;

    let cullingTimer: number | null = null;
    const scheduleCulling = (keepIds: string[] = []) => {
      if (cullingTimer !== null) {
        window.clearTimeout(cullingTimer);
      }
      cullingTimer = window.setTimeout(() => {
        cullingTimer = null;
        updateBlockCulling(workspace, keepIds);
      }, 0);
    };
    scheduleCullingRef.current = scheduleCulling;

    try {
      // Loading a large project can create thousands of blocks; suppress
      // per-block change events so autosave, analysis and culling run once.
      Blockly.Events.disable();
      try {
        Blockly.serialization.workspaces.load(initialState, workspace);
      } finally {
        Blockly.Events.enable();
      }
    } catch {
      workspace.clear();
      setFileError({ code: "invalid-fields" });
    }
    updateBlockCulling(workspace);
    allowedBlockIdsRef.current = new Set(workspace.getAllBlocks(false).map((block) => block.id));

    workspace.clearUndo();
    setBlockCount(workspace.getAllBlocks(false).length);
    setConnectionIssue(null);
    setActiveBlockId(null);
    setValidationReport(null);
    setAnalysisChecking(true);
    scheduleCulling();

    if (settingsRef.current.showEditorTools) {
      const minimap = new PositionedMinimap(workspace);
      minimap.init();
      minimapRef.current = minimap;
    }

    const listener = (event: unknown) => {
      const typedEvent = event as { type: string; isStart?: boolean; blockId?: string };
      if (typedEvent.type === Blockly.Events.VIEWPORT_CHANGE) {
        scheduleCulling();
        return;
      }

      if (typedEvent.type === Blockly.Events.BLOCK_DRAG) {
        if (typedEvent.isStart) {
          checker.clearLastIssue();
          hostRef.current?.classList.add("v6-block-dragging");
        } else {
          hostRef.current?.classList.remove("v6-block-dragging");
          const draggedBlock = typedEvent.blockId
            ? workspace.getBlockById(typedEvent.blockId)
            : null;
          if (draggedBlock && !draggedBlock.getParent()) {
            const issue = checker.takeLastIssue();
            if (issue) {
              setConnectionIssue(issue);
            }
            applyMagneticAlignment(workspace, draggedBlock.id, undefined, motionAllowed());
            playSoundRef.current("drop");
            scheduleCulling([draggedBlock.id]);
          } else if (draggedBlock) {
            checker.clearLastIssue();
            flashBlockConnection(draggedBlock, motionAllowed());
            playSoundRef.current("connect");
            scheduleCulling([draggedBlock.id]);
          } else {
            checker.clearLastIssue();
            scheduleCulling();
          }
        }
        return;
      }

      if (typedEvent.type === Blockly.Events.SELECTED) {
        const selected = Blockly.common.getSelected();
        const selectedId =
          selected && typeof selected === "object" && "id" in selected
            ? String((selected as { id?: unknown }).id ?? "")
            : "";
        const selectedBlock = selectedId ? workspace.getBlockById(selectedId) : null;
        setSelectedBlockId(selectedBlock ? selectedId : null);
        setSelectedBlocklyType(selectedBlock?.type ?? null);
      }

      if (typedEvent.type === Blockly.Events.BLOCK_CREATE) {
        const createdBlock = typedEvent.blockId ? workspace.getBlockById(typedEvent.blockId) : null;
        if (createdBlock) {
          const definition = getBlockDefinition(createdBlock.type);
          if (definition?.dangerous && !allowedBlockIdsRef.current.has(createdBlock.id)) {
            setDangerousPrompt({ blockId: createdBlock.id, type: createdBlock.type });
          } else {
            allowedBlockIdsRef.current.add(createdBlock.id);
          }
          if (
            createdBlock instanceof Blockly.BlockSvg &&
            motionAllowed() &&
            createdBlock.getSvgRoot()
          ) {
            playMotionClass(
              createdBlock.getSvgRoot(),
              "botforge-block-land",
              MOTION_DURATIONS.blockLandMs,
              true,
            );
          }
          window.dispatchEvent(
            new CustomEvent("botforge:workspace-action", {
              detail: { type: "block_add", blockType: createdBlock.type },
            }),
          );
        }
      }

      if (
        typedEvent.type === Blockly.Events.BLOCK_CREATE ||
        typedEvent.type === Blockly.Events.BLOCK_DELETE ||
        typedEvent.type === Blockly.Events.FINISHED_LOADING
      ) {
        setBlockCount(workspace.getAllBlocks(false).length);
        scheduleCulling();
      }

      if (PERSISTABLE_EVENT_TYPES.has(typedEvent.type)) {
        schedulePersistRef.current();
        if (analysisTimerRef.current !== null) {
          window.clearTimeout(analysisTimerRef.current);
        }
        analysisTimerRef.current = window.setTimeout(() => {
          analysisTimerRef.current = null;
          refreshAnalysisRef.current();
        }, 180);
      }
    };

    workspace.addChangeListener(listener);
    const stopTextRelayout = observeTextRelayout(() => workspaceRef.current);
    const onViewportInput = () => scheduleCulling();
    host.addEventListener("wheel", onViewportInput, { passive: true });
    host.addEventListener("pointerup", onViewportInput);
    host.addEventListener("keyup", onViewportInput);
    refreshAnalysisRef.current();

    return () => {
      stopTextRelayout();
      host.removeEventListener("wheel", onViewportInput);
      host.removeEventListener("pointerup", onViewportInput);
      host.removeEventListener("keyup", onViewportInput);
      host.classList.remove("v6-block-dragging");
      if (cullingTimer !== null) {
        window.clearTimeout(cullingTimer);
        cullingTimer = null;
      }
      scheduleCullingRef.current = () => undefined;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        if (!suppressNextSaveRef.current) {
          persistRef.current(false);
        }
      }
      suppressNextSaveRef.current = false;
      if (analysisTimerRef.current !== null) {
        window.clearTimeout(analysisTimerRef.current);
        analysisTimerRef.current = null;
      }
      analysisRequestRef.current += 1;
      minimapRef.current?.dispose();
      minimapRef.current = null;
      workspace.dispose();
      workspaceRef.current = null;
    };
  }, [locale, pluginKey, project.id, settings.showEditorTools]);

  // Theme and font changes update without losing undo history.
  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    workspace.setTheme(buildBotForgeTheme(settingsRef.current, locale));
    workspace.updateToolbox(
      buildToolbox(
        blockMessagesRef.current,
        pluginDefsRef.current,
        settingsRef.current.blockPalette === "colorblind",
      ),
    );
  }, [locale, settings.font, settings.highContrast, settings.theme, settings.blockPalette]);

  // Highlight the block that the simulator is currently executing.
  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    for (const block of workspace.getAllBlocks(false)) {
      if (block instanceof Blockly.BlockSvg) {
        block.getSvgRoot().classList.remove("botforge-active-block");
      }
    }
    if (activeBlockId) {
      const target = workspace.getBlockById(activeBlockId);
      if (target instanceof Blockly.BlockSvg) {
        target.getSvgRoot().classList.add("botforge-active-block");
      }
    }
  }, [activeBlockId, locale, settings.showEditorTools]);

  // A small spark at the block that actually worked (never a full-screen effect).
  useEffect(() => {
    function handleSimulatorAction(event: Event) {
      const detail = (event as CustomEvent<{ ok?: boolean; blockId?: string | null }>).detail;
      if (!detail?.ok || !detail.blockId || !motionAllowed()) {
        return;
      }
      const block = workspaceRef.current?.getBlockById(detail.blockId);
      if (!(block instanceof Blockly.BlockSvg)) {
        return;
      }
      const cancel = playMotionClass(
        block.getSvgRoot(),
        "botforge-success-spark",
        MOTION_DURATIONS.sparkMs,
        true,
      );
      sparkCancelsRef.current.push(cancel);
    }
    window.addEventListener("botforge:simulator-action", handleSimulatorAction);
    return () => {
      window.removeEventListener("botforge:simulator-action", handleSimulatorAction);
      for (const cancel of sparkCancelsRef.current) cancel();
      sparkCancelsRef.current = [];
    };
  }, []);

  // Run-ready pulse fires once when the project first becomes valid.
  const runReady = Boolean(validationReport?.valid && ir.blocks.length > 0);
  useEffect(() => {
    if (runReady && !prevRunReadyRef.current) {
      playMotionClass(
        runButtonRef.current,
        "botforge-run-ready-pulse",
        MOTION_DURATIONS.runPulseMs,
        motionActive(settings.motion, osPrefersReducedMotion()),
      );
    }
    prevRunReadyRef.current = runReady;
  }, [runReady, settings.motion]);

  // Offer the exact next fix through the mascot; it disappears once the project is healthy.
  useEffect(() => {
    if (!validationReport) {
      lastHintKeyRef.current = "";
      return;
    }
    const plan = buildDiagnosticHint(validationReport.diagnostics, irRef.current, t);
    if (!plan) {
      lastHintKeyRef.current = "";
      clearContextualHint();
      return;
    }
    if (plan.key !== lastHintKeyRef.current) {
      lastHintKeyRef.current = plan.key;
      offerContextualHint({
        mood: plan.mood,
        message: plan.message,
        actionLabel: plan.actionLabel,
        action: () => executeHintPlanRef.current(plan.plan),
      });
    }
  }, [validationReport, t]);

  // A wrong connection attempt also gets a one-click helper suggestion.
  useEffect(() => {
    if (!connectionIssue) {
      return;
    }
    const issueText = describeConnectionIssue(connectionIssue, t);
    if (connectionIssue.kind === "wrong-type") {
      const socketLabel = localizedSocket(connectionIssue.wanted, t);
      const converter = converterForIssue(connectionIssue);
      offerContextualHint({
        mood: "hint",
        message: `${issueText.message} ${t.hints.connectionDetail}`,
        actionLabel: converter
          ? locale === "fa"
            ? converter.title.fa
            : converter.title.en
          : interpolate(t.hints.connectionFix, { socket: socketLabel }),
        action: () => {
          if (converter) {
            withWorkspace((workspace) => {
              addBlockAtViewportCenter(workspace, converter.blockType);
            });
            return;
          }
          executeHintPlanRef.current({ kind: "add_helper_block", socket: connectionIssue.wanted });
        },
      });
    } else {
      offerContextualHint({
        mood: "hint",
        message: issueText.message,
        actionLabel: t.hints.showMe,
        action: () => {
          if (selectedBlocklyType) {
            setExplainedBlock(selectedBlocklyType);
          }
        },
      });
    }
  }, [connectionIssue, locale, selectedBlocklyType, t]);

  const tutorialLesson = tutorial ? getLesson(tutorial.lessonId) : null;
  const tutorialStep = tutorialLesson
    ? tutorialLesson.steps[
        Math.min(Math.max(0, tutorial?.stepIndex ?? 0), tutorialLesson.steps.length - 1)
      ]
    : undefined;
  const tutorialFocusBlock = tutorialStep?.focusBlock;

  // Highlight the block the active lesson is pointing at.
  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    for (const block of workspace.getAllBlocks(false)) {
      if (block instanceof Blockly.BlockSvg) {
        block.getSvgRoot().classList.remove("botforge-tutorial-block");
      }
    }
    if (tutorialFocusBlock) {
      for (const block of workspace.getBlocksByType(tutorialFocusBlock, false)) {
        if (block instanceof Blockly.BlockSvg) {
          block.getSvgRoot().classList.add("botforge-tutorial-block");
        }
      }
    }
  }, [tutorialFocusBlock, locale, settings.showEditorTools]);

  // Flush pending edits before sudden closes and tab switches.
  useEffect(() => {
    const flush = () => {
      if (!suppressNextSaveRef.current) {
        persistRef.current(false);
      }
    };
    const withTimer = () => {
      if (saveTimerRef.current !== null) {
        flush();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        withTimer();
      }
    };

    window.addEventListener("beforeunload", withTimer);
    window.addEventListener("pagehide", withTimer);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("beforeunload", withTimer);
      window.removeEventListener("pagehide", withTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (wasExportOpenRef.current && !exportOpen) {
      exportButtonRef.current?.focus();
    }
    wasExportOpenRef.current = exportOpen;
  }, [exportOpen]);

  const blockLocale = localizedMessages.blocks as unknown as Record<string, BlockSearchLocale>;
  const allBlockDefinitions = useMemo(() => [...CORE_BLOCKS, ...pluginDefs], [pluginDefs]);
  const searchResults = useMemo(() => {
    if (searchQuery.trim().length === 0) {
      return [];
    }
    return searchBlocks(allBlockDefinitions, searchQuery, (block) => {
      const text = blockLocale[block.type];
      return {
        name: text?.name ?? block.type,
        description: text?.description ?? "",
        keywords: [block.type, block.category].join(" "),
      };
    }).slice(0, 8);
  }, [allBlockDefinitions, blockLocale, searchQuery]);

  const existingBlockMatches = useMemo(
    () => searchExistingBlocks(ir.blocks, searchQuery, blockLocale),
    [ir.blocks, searchQuery, blockLocale],
  );

  function showToast(message: string) {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, TOAST_DURATION_MS);
  }

  function withWorkspace(action: (workspace: BlocklyTypes.WorkspaceSvg) => void) {
    const workspace = workspaceRef.current;
    if (workspace) {
      action(workspace);
    }
  }

  function handleAddBlockFromSearch(type: string) {
    withWorkspace((workspace) => {
      addBlockAtViewportCenter(workspace, type);
    });
    setBlockSearchState((current) => recordRecentBlock(type, current));
    setSearchQuery("");
  }

  function handlePanelAction(action: PanelAction) {
    setPanelState((current) => reducePanel(current, action));
  }

  function handleInspectorChange(field: string, value: string) {
    if (!selectedBlockId) return;
    const block = workspaceRef.current?.getBlockById(selectedBlockId);
    if (!block) return;
    block.setFieldValue(value, field);
    setInspectorTick((tick) => tick + 1);
    refreshAnalysisRef.current();
  }

  useEffect(() => {
    function handlePaletteBlock(event: Event) {
      const type = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (type && getBlockDefinition(type)) {
        handleAddBlockFromSearch(type);
      }
    }
    window.addEventListener("botforge:palette-block", handlePaletteBlock);
    return () => window.removeEventListener("botforge:palette-block", handlePaletteBlock);
  }, [handleAddBlockFromSearch]);

  useEffect(() => {
    savePanelState(project.id, panelState);
  }, [project.id, panelState]);

  useEffect(() => {
    if (panelState.open === "search") {
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [panelState.open]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (overflowOpen) {
        setOverflowOpen(false);
        hostRef.current?.focus();
        return;
      }
      if (searchQuery.trim().length > 0) {
        setSearchQuery("");
        return;
      }
      if (panelState.open) {
        setPanelState((current) => reducePanel(current, { type: "close" }));
        hostRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [overflowOpen, panelState.open, searchQuery]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const map: Record<string, PanelId> = {
        "1": "search",
        "2": "help",
        "3": "problems",
        "4": "simulator",
        "8": "inspector",
      };
      const panel = map[event.key];
      if (!panel) return;
      event.preventDefault();
      setPanelState((current) => reducePanel(current, { type: "toggle", panel }));
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    function findType(target: EventTarget | null): string | null {
      const element = target instanceof Element ? target : null;
      const draggable = element?.closest(".blocklyDraggable");
      const id = draggable?.getAttribute("data-id");
      if (!id) return null;
      return workspaceRef.current?.getBlockById(id)?.type ?? null;
    }
    const onOver = (event: MouseEvent) => {
      const type = findType(event.target);
      if (type) setHoveredBlockType(type);
    };
    const onLeave = () => setHoveredBlockType(null);
    host.addEventListener("mouseover", onOver);
    host.addEventListener("mouseleave", onLeave);
    return () => {
      host.removeEventListener("mouseover", onOver);
      host.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  function handleSaveFile() {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    const state = persistableState(workspace);
    if (!state) {
      setSaveStatus("unsaved");
      return;
    }
    const now = new Date().toISOString();
    const updatedProject: ProjectSummary = { ...projectRef.current, updatedAt: now };
    const file = createProjectFile(
      updatedProject,
      state,
      scenariosRef.current,
      now,
      databaseRef.current,
      pluginsRef.current,
      miniAppRef.current,
      stateMachineRef.current,
    );
    saveProjectDocument(file);
    projectRef.current = updatedProject;
    onSavedRef.current(updatedProject);
    setSaveStatus("saved");

    if (downloadProjectFile(file)) {
      showToast(
        interpolate(t.editor.saveFileSuccess, {
          name: `${sanitizeFileName(updatedProject.name)}.botforge`,
        }),
      );
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";

    if (!file) {
      return;
    }

    try {
      const raw = await readFileText(file);
      const parsed = parseProjectFile(raw);

      suppressNextSaveRef.current = true;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      saveProjectDocument(parsed);
      setFileError(null);
      onImportRef.current(parsed);
    } catch (error) {
      const code = error instanceof ProjectFileError ? error.code : "read";
      setFileError({ code });
    }
  }

  function currentSnapshot() {
    const workspace = workspaceRef.current;
    const state = workspace ? persistableState(workspace) : null;
    const safeState = state ?? emptyWorkspaceState();
    const raw = blocklyStateToIr(safeState, {
      id: projectRef.current.id,
      name: projectRef.current.name,
    });
    const expanded = expandPluginMacros(raw, pluginsRef.current);
    const withDatabase = databaseRef.current
      ? { ...expanded, database: databaseRef.current }
      : expanded;
    const snapshotIr = miniAppRef.current
      ? {
          ...withDatabase,
          miniApp: JSON.parse(JSON.stringify(miniAppRef.current)) as ProjectMiniApp,
        }
      : withDatabase;
    return { ir: snapshotIr, workspace: safeState };
  }

  function handleCopilotApply(candidate: ProjectIr) {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    const current = currentSnapshot();
    addSnapshot(projectRef.current.id, {
      label: t.collab.copilotBackupLabel,
      ir: current.ir,
      workspace: current.workspace,
    });
    try {
      Blockly.serialization.workspaces.load(irToWorkspaceState(candidate), workspace);
      workspace.clearUndo();
      setBlockCount(workspace.getAllBlocks(false).length);
      setSelectedBlockId(null);
      setSelectedBlocklyType(null);
      refreshAnalysisRef.current();
      schedulePersistRef.current();
      showToast(t.copilot.applied);
    } catch {
      showToast(t.copilot.errors.invalidIr);
    }
  }

  function handleRepairIr(candidate: ProjectIr) {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    const current = currentSnapshot();
    addSnapshot(projectRef.current.id, {
      label: t.validation.repaired,
      ir: current.ir,
      workspace: current.workspace,
    });
    try {
      Blockly.serialization.workspaces.load(irToWorkspaceState(candidate), workspace);
      workspace.clearUndo();
      setBlockCount(workspace.getAllBlocks(false).length);
      setSelectedBlockId(null);
      setSelectedBlocklyType(null);
      refreshAnalysisRef.current();
      schedulePersistRef.current();
      showToast(t.validation.repaired);
    } catch {
      showToast(t.copilot.errors.invalidIr);
    }
  }

  function handleRestoreSnapshot(snapshotWorkspace: Record<string, unknown>) {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    try {
      Blockly.serialization.workspaces.load(snapshotWorkspace, workspace);
      workspace.clearUndo();
      setBlockCount(workspace.getAllBlocks(false).length);
      setSelectedBlockId(null);
      setSelectedBlocklyType(null);
      refreshAnalysisRef.current();
      schedulePersistRef.current();
      showToast(t.collab.restored);
    } catch {
      showToast(t.copilot.errors.invalidIr);
    }
  }

  function handleScenariosChange(nextScenarios: ProjectScenario[]) {
    setScenarios(nextScenarios);
    scenariosRef.current = nextScenarios;
    schedulePersistRef.current();
  }

  function handleStateMachineChange(nextMachine: StateMachineDefinition) {
    setStateMachine(nextMachine);
    stateMachineRef.current = nextMachine;
    schedulePersistRef.current();
  }

  function handleStateMachineApply(candidate: ProjectIr) {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    const current = currentSnapshot();
    addSnapshot(projectRef.current.id, {
      label: t.stateMachine.title,
      ir: current.ir,
      workspace: current.workspace,
    });
    try {
      Blockly.serialization.workspaces.load(
        irToWorkspaceState({ ...candidate, blocks: candidate.blocks }),
        workspace,
      );
      workspace.clearUndo();
      setBlockCount(workspace.getAllBlocks(false).length);
      setSelectedBlockId(null);
      setSelectedBlocklyType(null);
      refreshAnalysisRef.current();
      schedulePersistRef.current();
    } catch {
      showToast(t.copilot.errors.invalidIr);
    }
  }

  function handleDatabaseChange(nextDatabase: ProjectDatabase) {
    setDatabase(nextDatabase);
    databaseRef.current = nextDatabase;
    setIr((current) => ({ ...current, database: nextDatabase }));
    schedulePersistRef.current();
  }

  function handleMiniAppChange(nextMiniApp: ProjectMiniApp) {
    setMiniApp(nextMiniApp);
    miniAppRef.current = nextMiniApp;
    setIr((current) => ({ ...current, miniApp: nextMiniApp }));
    schedulePersistRef.current();
    showToast(t.miniapp.saved);
  }

  function handleFocusBlock(blockId: string) {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    for (const block of workspace.getAllBlocks(false)) {
      if (block instanceof Blockly.BlockSvg) {
        block.getSvgRoot().classList.remove("botforge-error-focus");
      }
    }
    const target = workspace.getBlockById(blockId);
    if (target instanceof Blockly.BlockSvg) {
      workspace.centerOnBlock(blockId, true);
      Blockly.common.setSelected(target);
      setSelectedBlockId(blockId);
      setSelectedBlocklyType(target.type);
      target.getSvgRoot().classList.add("botforge-error-focus");
      scheduleCullingRef.current([blockId]);
    }
  }

  function handleKeepUpgraded() {
    const workspace = workspaceRef.current;
    if (workspace) {
      const state = persistableState(workspace);
      if (state) {
        const now = new Date().toISOString();
        const updatedProject: ProjectSummary = { ...projectRef.current, updatedAt: now };
        saveProjectDocument(
          createProjectFile(
            updatedProject,
            state,
            scenariosRef.current,
            now,
            databaseRef.current,
            pluginsRef.current,
            miniAppRef.current,
            stateMachineRef.current,
          ),
        );
        projectRef.current = updatedProject;
        onSavedRef.current(updatedProject);
      }
    }
    setMigrationNotice(null);
  }

  function handleRestoreBackup(backupKey: string) {
    void backupKey;
    if (restoreProjectBackup(projectRef.current.id)) {
      showToast(t.migration.restored);
      window.setTimeout(() => {
        try {
          window.location.reload();
        } catch {
          // Reload is unavailable in some test environments.
        }
      }, 200);
    }
  }

  function confirmDangerousBlock() {
    if (dangerousPrompt) {
      allowedBlockIdsRef.current.add(dangerousPrompt.blockId);
    }
    setDangerousPrompt(null);
  }

  function cancelDangerousBlock() {
    if (dangerousPrompt) {
      const workspace = workspaceRef.current;
      const block = workspace?.getBlockById(dangerousPrompt.blockId);
      if (block) {
        block.dispose(false);
      }
      allowedBlockIdsRef.current.delete(dangerousPrompt.blockId);
    }
    setDangerousPrompt(null);
  }

  function handleOnboardingRename(name: string) {
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }
    const renamed: ProjectSummary = {
      ...projectRef.current,
      name: trimmed,
      updatedAt: new Date().toISOString(),
    };
    projectRef.current = renamed;
    persistRef.current(true);
  }

  function handleOnboardingBreak() {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    const preferred = workspace.getBlockById("txt-menu");
    const target =
      preferred && preferred.type === "text_literal"
        ? preferred
        : (workspace
            .getBlocksByType("text_literal", false)
            .find((block) => String(block.getFieldValue("value") ?? "").trim().length > 0) ?? null);
    if (!target) {
      return;
    }
    const original = String(target.getFieldValue("value") ?? "");
    brokenOnboardingTextRef.current = {
      blockId: target.id,
      value: original.trim().length > 0 ? original : DEFAULT_WELCOME_MENU_TEXT,
    };
    target.setFieldValue("", "value");
    if (target instanceof Blockly.BlockSvg) {
      Blockly.common.setSelected(target);
    }
    refreshAnalysisRef.current();
  }

  function handleOnboardingFix() {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    const remembered = brokenOnboardingTextRef.current;
    const target = remembered
      ? workspace.getBlockById(remembered.blockId)
      : workspace.getBlockById("txt-menu");
    if (target && target.type === "text_literal") {
      target.setFieldValue(remembered?.value ?? DEFAULT_WELCOME_MENU_TEXT, "value");
      brokenOnboardingTextRef.current = null;
      refreshAnalysisRef.current();
    }
  }

  function handleOnboardingSimulate() {
    handlePanelAction({ type: "open", panel: "simulator" });
    setSimulateRequest((current) => ({ signal: current.signal + 1, command: "/start" }));
  }

  function handleOnboardingExport() {
    setExportOpen(true);
    onOnboardingComplete?.();
  }

  function defaultLiteralValue(type: string, messages: Messages): string {
    const blocks = messages.blocks as unknown as Record<
      string,
      { defaults?: Record<string, string> }
    >;
    const defaults = blocks[type]?.defaults ?? {};
    const value = defaults.value;
    if (value !== undefined) {
      return value;
    }
    if (type === "boolean_literal") {
      return "true";
    }
    if (type === "number_literal") {
      return "1";
    }
    return messages.hints.defaultText;
  }

  function createHelperBlock(
    workspace: BlocklyTypes.WorkspaceSvg,
    socket: string,
    messages: Messages,
  ): BlocklyTypes.Block | null {
    const helperTypes: Record<string, string> = {
      text: "text_literal",
      number: "number_literal",
      boolean: "boolean_literal",
      user: "user_sender",
      message: "received_message",
      list: "list_create",
      table: "table_row",
    };
    const helperType = helperTypes[socket];
    if (!helperType) {
      return null;
    }
    const helper = addBlockAtViewportCenter(workspace, helperType);
    const definition = getBlockDefinition(helperType);
    const defaults =
      (messages.blocks as unknown as Record<string, { defaults?: Record<string, string> }>)[
        helperType
      ]?.defaults ?? {};
    for (const [field, value] of Object.entries(defaults)) {
      if (helper.getField(field)) {
        helper.setFieldValue(value, field);
      }
    }
    if (helper.getField("value")) {
      helper.setFieldValue(defaultLiteralValue(helperType, messages), "value");
    }
    for (const part of definition?.parts ?? []) {
      if (part.kind !== "input-value" || part.socket !== "text") {
        continue;
      }
      const child = addBlockAtViewportCenter(workspace, "text_literal");
      child.setFieldValue(defaultLiteralValue("text_literal", messages), "value");
      const input = helper.getInput(part.name);
      if (input?.connection && child.outputConnection) {
        input.connection.connect(child.outputConnection);
      }
    }
    return helper;
  }

  function executeHintPlan(plan: HintActionPlan) {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return;
    }
    if (plan.kind === "add_starter_event") {
      addStarterBlock(workspace);
    } else if (plan.kind === "fill_missing_input") {
      const block = workspace.getBlockById(plan.blockId);
      const input = block?.getInput(plan.input);
      if (block && input?.connection && !input.connection.isConnected()) {
        const helper = createHelperBlock(workspace, plan.socket, t);
        if (helper?.outputConnection) {
          input.connection.connect(helper.outputConnection);
        }
      }
    } else if (plan.kind === "add_helper_block") {
      createHelperBlock(workspace, plan.socket, t);
    } else if (plan.kind === "set_field") {
      const block = workspace.getBlockById(plan.blockId);
      if (block?.getField(plan.field)) {
        block.setFieldValue(String(plan.value), plan.field);
      }
    } else if (plan.kind === "focus_block" && plan.blockId) {
      handleFocusBlock(plan.blockId);
    }
    refreshAnalysisRef.current();
    showToast(t.hints.fixed);
  }
  executeHintPlanRef.current = executeHintPlan;

  function currentSelectedLibraryRoot(): BlocklyTypes.Block | null {
    const commonSelected = Blockly.common.getSelected() as unknown as {
      getRootBlock?: () => BlocklyTypes.Block;
    } | null;
    if (commonSelected && typeof commonSelected.getRootBlock === "function") {
      return commonSelected.getRootBlock();
    }
    const workspace = workspaceRef.current;
    if (!workspace) {
      return null;
    }
    const byId = selectedBlockId ? workspace.getBlockById(selectedBlockId) : null;
    if (byId) {
      return byId.getRootBlock();
    }
    const tops = workspace.getTopBlocks(false);
    return tops[tops.length - 1] ?? null;
  }

  function handleSaveSelectedLibrary(name: string): string | null {
    const workspace = workspaceRef.current;
    if (!workspace) {
      return "empty-state";
    }
    const root = currentSelectedLibraryRoot();
    if (!root) {
      return "empty-state";
    }
    const state = captureBlockState(root);
    if (!state) {
      return "empty-state";
    }
    const result = addBlockLibrary(libraries, name, state);
    if (!result.ok) {
      return result.error;
    }
    setLibraries(result.libraries);
    saveBlockLibraries(result.libraries);
    showToast(t.libraries.saved);
    return null;
  }

  function handleInsertLibrary(library: BlockLibrary) {
    withWorkspace((workspace) => {
      let position: { x: number; y: number } | undefined;
      if ("getMetrics" in workspace && typeof workspace.getMetrics === "function") {
        const metrics = workspace.getMetrics();
        position = {
          x: Math.max(
            20,
            (Number.isFinite(metrics.viewLeft) ? metrics.viewLeft : 0) +
              metrics.viewWidth / 2 -
              120,
          ),
          y: Math.max(
            20,
            (Number.isFinite(metrics.viewTop) ? metrics.viewTop : 0) + metrics.viewHeight / 2 - 40,
          ),
        };
      }
      insertLibraryIntoWorkspace(workspace, library.state, position);
    });
    setLibraryOpen(false);
    showToast(t.libraries.inserted);
  }

  function handleDeleteLibrary(libraryId: string) {
    const next = removeBlockLibrary(libraries, libraryId);
    setLibraries(next);
    saveBlockLibraries(next);
  }

  function handleTourAssist(step: TutorialStepDefinition) {
    if (step.action === "simulate_reply") {
      const command = step.command ?? "/start";
      setSimulateRequest((current) => ({ signal: current.signal + 1, command }));
      return;
    }
    if (step.action === "add_block" && step.blockType) {
      const blockType = step.blockType;
      withWorkspace((workspace) => {
        addBlockAtViewportCenter(workspace, blockType);
      });
    }
  }

  const onboardingActive =
    onboardingProgress?.active === true &&
    onboardingProgress.completed !== true &&
    onboardingProgress.skipped !== true &&
    onboardingProgress.projectId === project.id;

  const onboardingAutoOpenedRef = useRef(false);
  useEffect(() => {
    if (onboardingActive && !onboardingAutoOpenedRef.current) {
      onboardingAutoOpenedRef.current = true;
      setPanelState((current) =>
        current.open ? current : reducePanel(current, { type: "open", panel: "problems" }),
      );
    } else if (!onboardingActive && onboardingAutoOpenedRef.current) {
      onboardingAutoOpenedRef.current = false;
      setPanelState((current) =>
        current.open === "problems" && !current.pinned
          ? reducePanel(current, { type: "close" })
          : current,
      );
    }
  }, [onboardingActive]);

  const parsedActiveTour = parseTourProgressId(questProgress?.activeTourId);
  const activeTour =
    parsedActiveTour && questProgress?.activeProjectId === project.id && parsedActiveTour
      ? resolveTour(parsedActiveTour.kind, parsedActiveTour.id, locale)
      : null;

  const activeTourKey = activeTour ? (questProgress?.activeTourId ?? "tour") : "";
  useEffect(() => {
    if (!activeTourKey) return;
    setPanelState((current) =>
      current.open === "simulator"
        ? current
        : reducePanel(current, { type: "open", panel: "simulator" }),
    );
  }, [activeTourKey]);

  const blockTexts = t.blocks as unknown as Record<string, BlockSearchLocale>;
  const hasDangerousBlocks = ir.blocks.some(
    (block) => getBlockDefinition(block.type)?.dangerous === true,
  );
  const dangerousBlockName = dangerousPrompt
    ? (blockTexts[dangerousPrompt.type]?.name ?? dangerousPrompt.type)
    : "";

  const activeBlock = activeBlockId
    ? ir.blocks.find((block) => block.id === activeBlockId)
    : undefined;
  const activeBlockName = activeBlock
    ? ((t.blocks as unknown as Record<string, BlockSearchLocale>)[activeBlock.type]?.name ??
      activeBlock.type)
    : activeBlockId;
  const selectedBlock = selectedBlockId
    ? ir.blocks.find((block) => block.id === selectedBlockId)
    : undefined;
  const selectedBlockType = selectedBlock?.type ?? selectedBlocklyType ?? undefined;
  const selectedBlockName = selectedBlockType
    ? (blockLocale[selectedBlockType]?.name ?? selectedBlockType)
    : null;
  const selectedRootForLibrary = currentSelectedLibraryRoot();
  const selectedLibraryBlockName = selectedRootForLibrary
    ? (blockLocale[selectedRootForLibrary.type]?.name ?? selectedRootForLibrary.type)
    : null;

  const issueText = connectionIssue ? describeConnectionIssue(connectionIssue, t) : null;
  const statusText =
    saveStatus === "saved"
      ? t.editor.saved
      : saveStatus === "saving"
        ? t.editor.saving
        : t.editor.unsaved;

  const selectedBlockInstance = selectedBlockId
    ? (workspaceRef.current?.getBlockById(selectedBlockId) ?? null)
    : null;
  const selectedFieldValues: Record<string, string> = {};
  if (selectedBlockInstance && selectedBlockType) {
    const definition = getBlockDefinition(selectedBlockType);
    for (const part of definition?.parts ?? []) {
      if (
        part.kind === "field-text" ||
        part.kind === "field-number" ||
        part.kind === "field-dropdown"
      ) {
        selectedFieldValues[part.name] = String(
          selectedBlockInstance.getFieldValue(part.name) ?? "",
        );
      }
    }
  }
  const tutorialLessonDef = tutorial ? getLesson(tutorial.lessonId) : null;
  const tutorialStepId = tutorialLessonDef?.steps[tutorial?.stepIndex ?? 0]?.id;
  const tutorialStepText =
    tutorial && tutorialLessonDef
      ? getLessonText(t, tutorial.lessonId)?.steps?.[tutorialStepId ?? ""]
      : undefined;
  const tutorialProgress =
    tutorial && tutorialLessonDef
      ? interpolate(t.editor.helpTutorialProgress, {
          current: number(tutorial.stepIndex + 1),
          total: number(tutorialLessonDef.steps.length),
        })
      : undefined;
  void inspectorTick;
  const activePanelTitle =
    panelState.open === "help"
      ? t.editor.panelHelpTitle
      : panelState.open === "problems"
        ? t.validation.title
        : panelState.open === "inspector"
          ? t.editor.panelInspectorTitle
          : t.simulator.title;

  function commitRename() {
    const trimmed = nameDraft.trim();
    setEditingName(false);
    if (trimmed && trimmed !== projectRef.current.name) {
      handleOnboardingRename(trimmed);
    } else {
      setNameDraft(projectRef.current.name);
    }
  }

  function handleRunPreview() {
    handlePanelAction({ type: "open", panel: "simulator" });
    setSimulateRequest((current) => ({
      signal: current.signal + 1,
      command: "/start",
    }));
  }

  const railItems: Array<{
    id: string;
    icon: IconName;
    label: string;
    action: () => void;
    pressed?: boolean;
  }> = [
    {
      id: "search",
      icon: "search",
      label: t.editor.panelPaletteTitle,
      pressed: panelState.open === "search",
      action: () => handlePanelAction({ type: "toggle", panel: "search" }),
    },
    {
      id: "help",
      icon: "learn",
      label: t.editor.panelHelpTitle,
      pressed: panelState.open === "help",
      action: () => handlePanelAction({ type: "toggle", panel: "help" }),
    },
    {
      id: "problems",
      icon: "bug",
      label: t.validation.title,
      pressed: panelState.open === "problems",
      action: () => handlePanelAction({ type: "toggle", panel: "problems" }),
    },
    {
      id: "inspector",
      icon: "sparkles",
      label: t.editor.panelInspectorTitle,
      pressed: panelState.open === "inspector",
      action: () => handlePanelAction({ type: "toggle", panel: "inspector" }),
    },
    {
      id: "simulator",
      icon: "continue",
      label: t.simulator.title,
      pressed: panelState.open === "simulator",
      action: () => handlePanelAction({ type: "toggle", panel: "simulator" }),
    },
    {
      id: "database",
      icon: "template",
      label: t.editor.databaseButton,
      action: () => setDatabaseOpen(true),
    },
    {
      id: "export",
      icon: "export",
      label: t.export.title,
      action: () => setExportOpen(true),
    },
    {
      id: "settings",
      icon: "settings",
      label: t.advanced.title,
      action: () => onOpenAdvanced?.(),
    },
  ];

  return (
    <div className="view view-editor">
      <a
        className="skip-link editor-skip-link"
        href="#keyboard-canvas"
        onClick={(event) => {
          event.preventDefault();
          setKeyboardCanvasOpen(true);
          window.requestAnimationFrame(() => {
            document.getElementById("keyboard-canvas")?.focus();
          });
        }}
      >
        {t.accessibility.skipToCanvas}
      </a>
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {editorAnnouncement}
      </div>
      <div className="editor-header v6-topbar">
        <div className="editor-title-group">
          <button
            type="button"
            className="back-button editor-home-button"
            onClick={onBackHome}
            aria-label={t.app.backHome}
            title={t.app.backHome}
          >
            <Icon name="arrow" size={18} className="icon-back" />
            <span className="editor-button-text">{t.app.backHome}</span>
          </button>
          {editingName ? (
            <input
              className="editor-name-input"
              aria-label={t.editor.renameProject}
              value={nameDraft}
              autoFocus
              maxLength={60}
              onChange={(event) => setNameDraft(event.target.value)}
              onBlur={commitRename}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                } else if (event.key === "Escape") {
                  setNameDraft(projectRef.current.name);
                  setEditingName(false);
                }
              }}
            />
          ) : (
            <h1
              className="editor-project-name"
              onDoubleClick={() => {
                setNameDraft(projectRef.current.name);
                setEditingName(true);
              }}
            >
              <bdi>{project.name}</bdi>
            </h1>
          )}
          {!editingName ? (
            <button
              type="button"
              className="icon-button editor-rename-button"
              aria-label={t.editor.renameProject}
              title={t.editor.renameProject}
              onClick={() => {
                setNameDraft(projectRef.current.name);
                setEditingName(true);
              }}
            >
              <Icon name="template" size={15} />
            </button>
          ) : null}
          <span className="save-status" role="status" aria-live="polite" data-status={saveStatus}>
            <span className="save-status-dot" aria-hidden="true" />
            <span>{statusText}</span>
          </span>
        </div>

        <div className="editor-file-actions">
          <button
            type="button"
            className="primary-button v6-run-button"
            ref={runButtonRef}
            onClick={handleRunPreview}
            title={t.editor.runPreview}
          >
            <Icon name="continue" size={17} />
            <span>{t.editor.runPreview}</span>
          </button>
          <button
            type="button"
            className="secondary-button v6-export-button"
            ref={exportButtonRef}
            onClick={() => setExportOpen(true)}
            data-tour="export"
          >
            <Icon name="export" size={17} />
            <span>{t.export.button}</span>
          </button>
          <button
            type="button"
            className="icon-button topbar-icon-button"
            onClick={() => withWorkspace((workspace) => undo(workspace))}
            aria-label={t.editor.undo}
            title={t.editor.undo}
          >
            <Icon name="undo" size={18} />
          </button>
          <button
            type="button"
            className="icon-button topbar-icon-button"
            onClick={() => withWorkspace((workspace) => redo(workspace))}
            aria-label={t.editor.redo}
            title={t.editor.redo}
          >
            <Icon name="redo" size={18} />
          </button>
          <button
            type="button"
            className="icon-button topbar-icon-button"
            aria-label={t.editor.moreActions}
            aria-haspopup="menu"
            aria-expanded={overflowOpen}
            title={t.editor.moreActions}
            onClick={() => setOverflowOpen((open) => !open)}
          >
            <span aria-hidden="true" className="overflow-dots">
              ⋯
            </span>
          </button>
        </div>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".botforge,application/json"
        className="visually-hidden"
        aria-label={t.editor.openFile}
        tabIndex={-1}
        onChange={handleFileChange}
      />
      <div
        className={`editor-overflow-panel${overflowOpen ? "" : " is-collapsed"}`}
        role="menu"
        aria-label={t.editor.moreActions}
      >
        <div className="editor-overflow-tools">
          {onToggleLanguage ? (
            <button
              type="button"
              role="menuitem"
              className="secondary-button"
              onClick={() => {
                onToggleLanguage();
                setOverflowOpen(false);
              }}
            >
              <Icon name="globe" size={17} />
              <span>{t.app.languageSwitchLabel}</span>
            </button>
          ) : null}
          {onToggleTheme ? (
            <button
              type="button"
              role="menuitem"
              className="secondary-button"
              onClick={() => {
                onToggleTheme();
                setOverflowOpen(false);
              }}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
              <span>{theme === "dark" ? t.app.themeLabelLight : t.app.themeLabelDark}</span>
            </button>
          ) : null}
          {onOpenAdvanced ? (
            <button
              type="button"
              role="menuitem"
              className="secondary-button"
              onClick={() => {
                setOverflowOpen(false);
                onOpenAdvanced();
              }}
            >
              <Icon name="settings" size={17} />
              <span>{t.advanced.title}</span>
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className="secondary-button"
            onClick={() => {
              setOverflowOpen(false);
              setKeyboardCanvasOpen(true);
            }}
          >
            <Icon name="group" size={17} />
            <span>{t.accessibility.openKeyboardCanvas}</span>
          </button>
        </div>
      </div>

      {recoveryNotice ? (
        <div className="editor-alert editor-alert-info" role="status">
          <div>
            <strong>{t.crash.recoveredTitle}</strong>
            <p>{t.crash.recoveredMessage}</p>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setRecoveryNotice(false)}
          >
            {t.crash.dismiss}
          </button>
        </div>
      ) : null}

      {fileError ? (
        <ErrorNotice
          code={fileError.code}
          onDismiss={() => setFileError(null)}
          onAction={(action) => {
            if (action === "openFile") {
              fileInputRef.current?.click();
            } else if (action === "restoreBackup") {
              handleRestoreBackup("");
            } else if (action === "downloadBundle") {
              downloadBugBundle(
                `${fileError.code}\n${t.editor.projectErrors[fileError.code] ?? ""}`,
              );
            } else if (action === "reload") {
              window.location.reload();
            }
          }}
        />
      ) : null}

      {migrationNotice ? (
        <div className="editor-alert editor-alert-info" role="status">
          <div>
            <strong>{t.migration.noticeTitle}</strong>
            <p>{t.migration.noticeMessage}</p>
          </div>
          <div className="alert-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => handleRestoreBackup(migrationNotice.backupKey)}
            >
              {t.migration.restore}
            </button>
            <button type="button" className="primary-button" onClick={handleKeepUpgraded}>
              {t.migration.keep}
            </button>
          </div>
        </div>
      ) : null}

      {onboardingActive && onboardingProgress ? (
        <FirstTenMinutes
          progress={onboardingProgress}
          projectName={project.name}
          onRename={handleOnboardingRename}
          onBreak={handleOnboardingBreak}
          onFix={handleOnboardingFix}
          onSimulate={handleOnboardingSimulate}
          onOpenExport={handleOnboardingExport}
          onAdvance={() => onOnboardingAdvance?.()}
          onSkip={() => onOnboardingSkip?.()}
        />
      ) : null}

      {hasDangerousBlocks ? (
        <div className="editor-alert editor-alert-danger" role="note">
          <div>
            <strong>{t.editor.dangerBadge}</strong>
            <p>{t.editor.dangerProjectWarning}</p>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="editor-toast" role="status" aria-live="polite">
          <Icon name="check" size={18} />
          <span>{toast}</span>
        </div>
      ) : null}

      <div
        className="editor-toolbar"
        role="toolbar"
        aria-label={t.advanced.editorTools}
        data-tour="toolbar"
      >
        <button
          type="button"
          className="toolbar-button"
          onClick={() => fileInputRef.current?.click()}
          title={t.editor.openFile}
        >
          <Icon name="folder" size={18} />
          <span className="visually-hidden">{t.editor.openFile}</span>
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={handleSaveFile}
          aria-label={t.editor.saveFile}
          title={t.editor.saveFile}
        >
          <Icon name="save" size={18} />
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={() => setMiniAppOpen(true)}
          aria-label={t.miniapp.button}
          title={t.miniapp.button}
        >
          <Icon name="mascot" size={18} />
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={() => setDeployOpen(true)}
          aria-label={t.deploy.button}
          title={t.deploy.button}
        >
          <Icon name="globe" size={18} />
        </button>
        <span className="toolbar-divider" aria-hidden="true" />
        <button
          type="button"
          className="toolbar-button"
          onClick={() => withWorkspace((workspace) => undo(workspace))}
          aria-label={t.editor.undo}
          title={t.editor.undo}
        >
          <Icon name="undo" size={21} />
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={() => withWorkspace((workspace) => redo(workspace))}
          aria-label={t.editor.redo}
          title={t.editor.redo}
        >
          <Icon name="redo" size={21} />
        </button>

        <span className="toolbar-divider" aria-hidden="true" />

        <button
          type="button"
          className="toolbar-button"
          onClick={() => withWorkspace((workspace) => zoomOut(workspace))}
          aria-label={t.editor.zoomOut}
          title={t.editor.zoomOut}
        >
          <Icon name="zoom-out" size={21} />
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={() => withWorkspace((workspace) => zoomIn(workspace))}
          aria-label={t.editor.zoomIn}
          title={t.editor.zoomIn}
        >
          <Icon name="zoom-in" size={21} />
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={() => withWorkspace((workspace) => zoomToFit(workspace))}
          aria-label={t.editor.zoomToFit}
          title={t.editor.zoomToFit}
        >
          <Icon name="fit" size={21} />
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={() => setExplainedBlock(selectedBlockType ?? "event_command")}
          aria-label={t.learning.explainBlock}
          title={t.learning.explainBlock}
        >
          <Icon name="learn" size={21} />
          <span className="toolbar-label">{t.learning.explainBlock}</span>
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={() => setCopilotOpen(true)}
          aria-label={t.copilot.button}
          title={t.copilot.button}
        >
          <Icon name="sparkles" size={21} />
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={() => setHistoryOpen(true)}
          aria-label={t.collab.historyButton}
          title={t.collab.historyButton}
        >
          <Icon name="continue" size={21} />
        </button>

        {settings.mode !== "beginner" ? (
          <>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setLibraryOpen(true)}
              aria-label={t.libraries.button}
              title={t.libraries.button}
            >
              <Icon name="folder" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setStateMachineOpen(true)}
              aria-label={t.stateMachine.title}
              title={t.stateMachine.title}
            >
              <Icon name="group" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setValidationToolsOpen(true)}
              aria-label={t.validationTools.title}
              title={t.validationTools.title}
            >
              <Icon name="check" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setKeyboardCanvasOpen((open) => !open)}
              aria-label={t.accessibility.openKeyboardCanvas}
              aria-pressed={keyboardCanvasOpen}
              title={t.accessibility.openKeyboardCanvas}
            >
              <Icon name="group" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setAiMemoryOpen(true)}
              aria-label={t.aiMemory.open}
              title={t.aiMemory.open}
            >
              <Icon name="sparkles" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setShopBuilderOpen(true)}
              aria-label={t.commerce.open}
              title={t.commerce.open}
            >
              <Icon name="template" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setChannelOpsOpen(true)}
              aria-label={t.channels.open}
              title={t.channels.open}
            >
              <Icon name="globe" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setFleetOpen(true)}
              aria-label={t.fleet.open}
              title={t.fleet.open}
            >
              <Icon name="forge" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setBotProfilesOpen(true)}
              aria-label={t.botProfiles.title}
              title={t.botProfiles.title}
            >
              <Icon name="mascot" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => setAnalyticsOpen(true)}
              aria-label={t.analytics.title}
              title={t.analytics.title}
            >
              <Icon name="continue" size={21} />
            </button>
          </>
        ) : null}

        <button
          type="button"
          className="toolbar-button"
          onClick={() => setBackupOpen(true)}
          aria-label={t.backup.title}
          title={t.backup.title}
        >
          <Icon name="save" size={21} />
          <span className="toolbar-label">{t.backup.title}</span>
        </button>

        {settings.showEditorTools ? (
          <>
            <span className="toolbar-divider" aria-hidden="true" />
            <button
              type="button"
              className="toolbar-button"
              onClick={() => withWorkspace((workspace) => void duplicateSelectedBlock(workspace))}
              aria-label={t.editor.duplicate}
              title={t.editor.duplicate}
            >
              <Icon name="copy" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() =>
                withWorkspace(
                  (workspace) => void groupAndCollapseSelected(workspace, t.editor.groupLabel),
                )
              }
              aria-label={t.editor.groupCollapse}
              title={t.editor.groupCollapse}
            >
              <Icon name="group" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => withWorkspace((workspace) => void expandSelected(workspace))}
              aria-label={t.editor.expandSelected}
              title={t.editor.expandSelected}
            >
              <Icon name="expand" size={21} />
            </button>
            <button
              type="button"
              className="toolbar-button"
              onClick={() => withWorkspace((workspace) => void tidyUp(workspace))}
              aria-label={t.editor.tidyUp}
              title={t.editor.tidyUp}
            >
              <Icon name="tidy" size={21} />
            </button>
          </>
        ) : null}

        <span className="toolbar-count" aria-live="polite">
          {interpolate(t.editor.blockCount, { count: number(blockCount) })}
        </span>
      </div>

      {activeTour && questProgress ? (
        <QuestCoach
          tour={activeTour}
          stepIndex={questProgress.activeStepIndex}
          onStep={(index) => onTourStep?.(index)}
          onComplete={() => onTourComplete?.()}
          onSkip={() => onTourSkip?.()}
          onAssist={handleTourAssist}
          onExplainBlock={(type) => setExplainedBlock(type)}
        />
      ) : null}

      {!activeTour && tutorial && tutorialLesson ? (
        <LessonCoach
          lessonId={tutorial.lessonId}
          stepIndex={tutorial.stepIndex}
          onStep={tutorial.onStep}
          onComplete={tutorial.onComplete}
          onPause={tutorial.onPause}
          onExplainBlock={(type) => setExplainedBlock(type)}
        />
      ) : null}

      <div className="editor-workspace-grid">
        <div className="editor-main-column">
          <div
            className={`editor-search-row${panelState.open === "search" ? "" : " is-collapsed"}`}
          >
            <div className="v6-palette-header">
              <strong>{t.editor.panelPaletteTitle}</strong>
              <button
                type="button"
                className="icon-button"
                aria-label={t.editor.panelClose}
                onClick={() => handlePanelAction({ type: "close" })}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="block-search" data-tour="block-search">
              <Icon name="sparkles" size={18} />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setSearchQuery("");
                  }
                }}
                placeholder={t.editor.searchPlaceholder}
                aria-label={t.editor.searchLabel}
                autoComplete="off"
                spellCheck={false}
              />
              {searchQuery.trim().length > 0 ? (
                <div className="block-search-results">
                  {existingBlockMatches.length > 0 ? (
                    <div className="search-section">
                      <p className="search-section-label">{t.editor.existingBlocks}</p>
                      <ul aria-label={t.editor.existingBlocks}>
                        {existingBlockMatches.map((match) => (
                          <li key={match.block.id} className="search-result-row">
                            <button
                              type="button"
                              className="search-result search-existing-result"
                              onClick={() => {
                                handleFocusBlock(match.block.id);
                                setSearchQuery("");
                              }}
                            >
                              <span
                                className={`search-result-dot tone-${getBlockDefinition(match.block.type)?.category ?? "events"}`}
                              />
                              <span>
                                <strong>{match.label}</strong>
                                <small>
                                  <bdi>{match.detail}</bdi>
                                </small>
                              </span>
                              <span className="search-jump-label">
                                <Icon name="fit" size={16} />
                                <span>{t.editor.jumpToBlock}</span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {searchResults.length > 0 ? (
                    <div className="search-section">
                      <p className="search-section-label">{t.editor.addBlocksLabel}</p>
                      <ul aria-label={t.editor.searchResults}>
                        {searchResults.map((block) => {
                          const text = blockLocale[block.type];
                          const name = text?.name ?? block.type;
                          return (
                            <li key={block.type} className="search-result-row">
                              <button
                                type="button"
                                className="search-result"
                                onClick={() => handleAddBlockFromSearch(block.type)}
                              >
                                <span className={`search-result-dot tone-${block.category}`} />
                                <span>
                                  <strong>{name}</strong>
                                  <small>{text?.description ?? ""}</small>
                                </span>
                              </button>
                              <button
                                type="button"
                                className="icon-button search-explain-button"
                                onClick={() => setExplainedBlock(block.type)}
                                aria-label={interpolate(t.learning.explainBlockLabel, { name })}
                                title={t.learning.explainBlock}
                              >
                                <Icon name="learn" size={17} />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                  {searchResults.length === 0 && existingBlockMatches.length === 0 ? (
                    <p className="search-empty">
                      {interpolate(t.editor.searchNoResults, { query: searchQuery.trim() })}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            <PaletteExtras
              searchQuery={searchQuery}
              recent={blockSearchState.recent}
              favorites={blockSearchState.favorites}
              onAddBlock={handleAddBlockFromSearch}
              onToggleFavorite={(type) =>
                setBlockSearchState((current) => toggleFavoriteBlock(type, current))
              }
            />
            <div className="editor-search-meta">
              <p className="search-hint">{t.editor.searchHint}</p>
              <button
                type="button"
                className="text-button"
                onClick={() => window.dispatchEvent(new Event("botforge:mascot-hint"))}
              >
                {t.editor.hintButton}
              </button>
            </div>
          </div>

          {selectedBlockType && selectedBlockName ? (
            <div className="selected-block-bar">
              <span>{interpolate(t.editor.selectedBlock, { name: selectedBlockName })}</span>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setExplainedBlock(selectedBlockType)}
              >
                <Icon name="learn" size={17} />
                <span>{t.learning.explainBlock}</span>
              </button>
            </div>
          ) : null}

          {keyboardCanvasOpen ? (
            <KeyboardCanvasPanel
              workspace={workspaceRef.current}
              definitions={[...CORE_BLOCKS, ...pluginDefsRef.current]}
              onSelectBlock={(blockId) => setSelectedBlockId(blockId)}
              onAnnounce={(text) => setEditorAnnouncement(text)}
              onClose={() => setKeyboardCanvasOpen(false)}
            />
          ) : null}

          <div
            className="workspace-stage"
            data-tour="workspace"
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes("text/x-botforge-block")) {
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
              }
            }}
            onDrop={(event) => {
              const type = event.dataTransfer.getData("text/x-botforge-block");
              if (type && getBlockDefinition(type)) {
                event.preventDefault();
                handleAddBlockFromSearch(type);
              }
            }}
          >
            <div
              id="botforge-canvas"
              ref={hostRef}
              className="blockly-host"
              role="application"
              aria-label={t.editor.workspaceLabel}
              tabIndex={0}
            />

            {blockCount === 0 ? (
              <div className="editor-empty">
                <div className="editor-empty-card">
                  <div className="empty-mascot" aria-hidden="true">
                    <Icon name="mascot" size={64} />
                  </div>
                  <h2>{t.editor.emptyTitle}</h2>
                  <p>{t.editor.emptyText}</p>
                  <button
                    type="button"
                    className="primary-button big-button"
                    onClick={() => withWorkspace((workspace) => addStarterBlock(workspace))}
                  >
                    <Icon name="sparkles" size={20} />
                    <span>{t.editor.addStarter}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {issueText ? (
              <div className="editor-alert editor-alert-connection" role="alert">
                <div>
                  <strong>{issueText.title}</strong>
                  <p>{issueText.message}</p>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setConnectionIssue(null)}
                  aria-label={t.editor.dismiss}
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <aside
          className={`editor-side-panel${panelState.open && panelState.open !== "search" ? "" : " is-collapsed"}`}
          aria-label={activePanelTitle}
          data-tour="validation"
          style={{ width: `${panelState.width}px` }}
        >
          <PanelResizeHandle
            width={panelState.width}
            label={t.editor.panelResize}
            onChange={(width) => handlePanelAction({ type: "resize", width })}
          />
          <div className="side-panel-topbar">
            <strong>{activePanelTitle}</strong>
            <div className="side-panel-topbar-actions">
              <PanelPinButton
                pinned={panelState.pinned}
                onToggle={() => handlePanelAction({ type: "toggle-pin" })}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={t.editor.panelClose}
                onClick={() => {
                  handlePanelAction({ type: "close" });
                  hostRef.current?.focus();
                }}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          </div>
          <div className={`v6-panel-section${panelState.open === "help" ? " is-active" : ""}`}>
            <ContextHelpCard
              blockType={hoveredBlockType ?? selectedBlockType ?? null}
              onShowMe={selectedBlockId ? () => handleFocusBlock(selectedBlockId) : undefined}
            />
            <TutorialTipCard
              title={tutorialStepText?.title}
              body={tutorialStepText?.body}
              tip={tutorialStepText?.tip}
              progress={tutorialProgress}
            />
          </div>
          <div
            className={`v6-panel-section${
              panelState.open === "help" || panelState.open === "problems" ? " is-active" : ""
            }`}
          >
            <ValidationPanel
              report={validationReport}
              checking={analysisChecking}
              ir={ir}
              onFocusBlock={handleFocusBlock}
              onApplyFix={handleRepairIr}
            />
          </div>
          <div className={`v6-panel-section${panelState.open === "simulator" ? " is-active" : ""}`}>
            <SimulatorPanel
              getIr={resolveCurrentIr}
              activeBlockName={activeBlockName}
              autoRunSignal={simulateRequest.signal}
              autoRunCommand={simulateRequest.command}
              onActiveBlockChange={setActiveBlockId}
              hasMiniApp={Boolean(
                miniApp?.enabled || ir.blocks.some((block) => block.type === "event_mini_app"),
              )}
            />
            <ScenarioPanel
              getIr={resolveCurrentIr}
              scenarios={scenarios}
              onChange={handleScenariosChange}
            />
          </div>
          <div className={`v6-panel-section${panelState.open === "inspector" ? " is-active" : ""}`}>
            <InspectorPanel
              blockType={selectedBlockType ?? null}
              values={selectedFieldValues}
              onChange={handleInspectorChange}
            />
          </div>
        </aside>
      </div>

      <aside
        className="editor-right-rail"
        aria-label={t.editor.railLabel}
        dir={locale === "fa" ? "rtl" : "ltr"}
      >
        {railItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className="rail-button"
            data-rail={item.id}
            aria-label={item.label}
            title={item.label}
            aria-pressed={item.pressed}
            onClick={item.action}
          >
            <Icon name={item.icon} size={18} />
            <span className="rail-label">{item.label}</span>
          </button>
        ))}
      </aside>

      {dangerousPrompt ? (
        <div className="dialog-backdrop">
          <div
            className="advanced-panel danger-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="danger-title"
            aria-describedby="danger-text"
          >
            <div className="advanced-panel-header">
              <div>
                <h2 id="danger-title">{t.editor.dangerTitle}</h2>
                <p className="panel-subtitle" id="danger-text">
                  {interpolate(t.editor.dangerText, { name: dangerousBlockName })}
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={cancelDangerousBlock}
                aria-label={t.editor.dangerCancel}
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            <div className="advanced-panel-body danger-dialog-actions">
              <span className="danger-badge">{t.editor.dangerBadge}</span>
              <div className="alert-actions">
                <button type="button" className="secondary-button" onClick={cancelDangerousBlock}>
                  {t.editor.dangerCancel}
                </button>
                <button type="button" className="danger-button" onClick={confirmDangerousBlock}>
                  {t.editor.dangerConfirm}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {databaseOpen ? (
        <DatabaseDesigner
          projectId={project.id}
          database={databaseRef.current}
          onChange={handleDatabaseChange}
          onClose={() => setDatabaseOpen(false)}
        />
      ) : null}

      {stateMachineOpen ? (
        <StateMachineDesigner
          project={{ id: project.id, name: project.name }}
          machine={stateMachine}
          onChange={handleStateMachineChange}
          onApply={handleStateMachineApply}
          onClose={() => setStateMachineOpen(false)}
        />
      ) : null}

      {validationToolsOpen ? (
        <ValidationToolboxDialog onClose={() => setValidationToolsOpen(false)} />
      ) : null}
      {shopBuilderOpen ? (
        <ShopBuilderDialog projectName={project.name} onClose={() => setShopBuilderOpen(false)} />
      ) : null}
      {channelOpsOpen ? (
        <ChannelOpsDialog projectName={project.name} onClose={() => setChannelOpsOpen(false)} />
      ) : null}
      {fleetOpen ? <FleetDialog onClose={() => setFleetOpen(false)} /> : null}
      {aiMemoryOpen ? (
        <AiMemoryDialog
          projectName={project.name}
          usedKeys={Array.from(
            new Set(
              ir.blocks
                .filter((block) => block.type === "memory_save" || block.type === "memory_recall")
                .map((block) => String(block.fields?.key ?? ""))
                .filter((key) => key.length > 0),
            ),
          )}
          onAdd={(type, key, fallback) => {
            withWorkspace((workspace) => {
              const block = addBlockAtViewportCenter(workspace, type);
              block.setFieldValue(key, "key");
              if (type === "memory_recall") {
                block.setFieldValue(fallback, "fallback");
              } else {
                const literal = workspace.newBlock("text_literal");
                if (literal instanceof Blockly.BlockSvg) {
                  literal.initSvg();
                  literal.render();
                  literal.setFieldValue(t.aiMemory.defaultValue, "value");
                  literal.moveBy(40, 80);
                  const target = block.inputList.find((input) => input.name === "value");
                  if (
                    target?.connection &&
                    literal.outputConnection &&
                    workspace.connectionChecker.canConnect(
                      literal.outputConnection,
                      target.connection,
                      false,
                    )
                  ) {
                    literal.outputConnection.connect(target.connection);
                  }
                }
              }
              if (block instanceof Blockly.BlockSvg) {
                block.select();
              }
            });
            const name =
              type === "memory_save" ? t.blocks.memory_save.name : t.blocks.memory_recall.name;
            setToast(interpolate(t.aiMemory.added, { name, key }));
          }}
          onClose={() => setAiMemoryOpen(false)}
        />
      ) : null}
      {botProfilesOpen ? (
        <BotProfilesDialog
          project={{ id: project.id, name: project.name }}
          onClose={() => setBotProfilesOpen(false)}
        />
      ) : null}

      {analyticsOpen ? <AnalyticsDashboardDialog onClose={() => setAnalyticsOpen(false)} /> : null}

      {backupOpen ? (
        <BackupCenterDialog onClose={() => setBackupOpen(false)} onRestored={() => undefined} />
      ) : null}

      {exportOpen ? (
        <ExportDialog
          projectName={project.name}
          getIr={resolveCurrentIr}
          onClose={() => setExportOpen(false)}
        />
      ) : null}

      {explainedBlock ? (
        <ExplainDialog
          blockType={explainedBlock}
          onSelectBlock={setExplainedBlock}
          onClose={() => setExplainedBlock(null)}
        />
      ) : null}

      {copilotOpen ? (
        <CopilotDialog onApply={handleCopilotApply} onClose={() => setCopilotOpen(false)} />
      ) : null}

      {deployOpen ? (
        <DeployDialog
          projectName={project.name}
          getIr={resolveCurrentIr}
          onClose={() => setDeployOpen(false)}
        />
      ) : null}

      {miniAppOpen ? (
        <MiniAppDialog
          miniApp={miniApp}
          onSave={handleMiniAppChange}
          onClose={() => setMiniAppOpen(false)}
        />
      ) : null}

      {historyOpen ? (
        <HistoryDialog
          projectId={project.id}
          ir={ir}
          getCurrentSnapshot={currentSnapshot}
          onRestore={handleRestoreSnapshot}
          onClose={() => setHistoryOpen(false)}
        />
      ) : null}
      {libraryOpen ? (
        <LibraryDialog
          libraries={libraries}
          selectedBlockName={selectedLibraryBlockName}
          onSaveSelected={handleSaveSelectedLibrary}
          onInsert={handleInsertLibrary}
          onDelete={handleDeleteLibrary}
          onClose={() => setLibraryOpen(false)}
        />
      ) : null}
    </div>
  );
}
