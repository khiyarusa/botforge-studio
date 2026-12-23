import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n";
import { LivingQuestPanel } from "../components/LivingQuestPanel";
import { createProjectFile, saveProjectDocument } from "../project-file";
import {
  CHAIN_PROGRESS_KEY,
  CONCEPT_DEMOS,
  QUEST_CHAINS,
  chainPercent,
  loadChainProgress,
  markChainStep,
  startChain,
  undoChainStep,
  validateConcepts,
  validateQuestChains,
} from "../v5/living-tutorials";
import {
  applySandboxWorkspace,
  createSandboxCopy,
  loadSandbox,
  redoSandbox,
  undoSandbox,
} from "../v5/sandbox";

beforeEach(() => window.localStorage.clear());

describe("stage 52 living tutorials and quest chains", () => {
  it("keeps every chain and concept demo valid with EN/FA parity and detects broken steps", () => {
    expect(validateQuestChains()).toEqual([]);
    expect(validateConcepts()).toEqual([]);
    expect(QUEST_CHAINS.map((chain) => chain.id)).toEqual([
      "shop-chain",
      "group-chain",
      "quiz-chain",
      "booking-chain",
    ]);
    expect(CONCEPT_DEMOS.length).toBeGreaterThanOrEqual(6);
    const broken = validateQuestChains([{ ...QUEST_CHAINS[0]!, templateId: "missing-template" }]);
    expect(broken.join(" ")).toContain("unknown template");
    const brokenConcept = validateConcepts([{ ...CONCEPT_DEMOS[0]!, blockType: "nope_block" }]);
    expect(brokenConcept.join(" ")).toContain("unknown block");
  });

  it("stores checkpoints locally, resumes after restart, supports undo and never calls network", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    let progress = startChain("shop-chain", "project-1");
    expect(progress["shop-chain"]?.completedSteps).toEqual(["start"]);
    progress = markChainStep("shop-chain", "products");
    progress = markChainStep("shop-chain", "test");
    expect(progress["shop-chain"]?.completed).toBe(true);
    expect(progress["shop-chain"]?.checkpoints).toEqual(["start", "products", "test"]);
    expect(chainPercent(QUEST_CHAINS[0]!, progress["shop-chain"])).toBe(100);
    expect(window.localStorage.getItem(CHAIN_PROGRESS_KEY)).toContain("project-1");
    expect(loadChainProgress()["shop-chain"]?.completed).toBe(true);
    progress = undoChainStep("shop-chain");
    expect(progress["shop-chain"]?.completed).toBe(false);
    expect(progress["shop-chain"]?.completedSteps).toEqual(["start", "products"]);
    // Corrupt storage is safely ignored.
    window.localStorage.setItem(CHAIN_PROGRESS_KEY, "{oops");
    expect(loadChainProgress()).toEqual({});
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("creates a sandbox copy that never changes the real project and supports undo/redo", () => {
    const project = {
      id: "real-project",
      name: "ربات واقعی 🛍️",
      sourceKind: "blank" as const,
      sourceId: null,
      createdAt: "2026-12-23T00:00:00.000Z",
      updatedAt: "2026-12-23T00:00:00.000Z",
    };
    const workspaceA = { blocks: { languageVersion: 0, blocks: [{ type: "event_command" }] } };
    saveProjectDocument(createProjectFile(project, workspaceA));
    const before = window.localStorage.getItem("botforge.project.v1.real-project");
    const sandbox = createSandboxCopy("real-project", "sandbox-1", "Practice");
    expect(sandbox?.projectId).toBe("sandbox-1");
    expect(window.localStorage.getItem("botforge.project.v1.real-project")).toBe(before);
    const workspaceB = {
      blocks: { languageVersion: 0, blocks: [{ type: "event_command" }, { type: "send_message" }] },
    };
    const edited = applySandboxWorkspace(sandbox!, workspaceB, "Added reply");
    expect(edited.snapshots.length).toBe(2);
    expect(loadSandbox("sandbox-1")?.workspace).toEqual(workspaceB);
    const undone = undoSandbox(edited);
    expect(undone.workspace).toEqual(workspaceA);
    const redone = redoSandbox(undone);
    expect(redone.workspace).toEqual(workspaceB);
    expect(createSandboxCopy("missing", "sandbox-2")).toBeNull();
  });

  it("lets a beginner start, checkpoint, finish and resume a chain with a working bot reward", async () => {
    const user = userEvent.setup();
    const onStart = vi.fn((chainId: string) => {
      startChain(chainId, `project-${chainId}`);
    });
    const view = render(
      <I18nProvider locale="en" persianNumerals={false}>
        <LivingQuestPanel onStartChain={onStart} />
      </I18nProvider>,
    );
    const shopCard = screen.getByText("Shop bot chain").closest("article") as HTMLElement;
    await user.click(within(shopCard).getByRole("button", { name: "Start chain" }));
    expect(onStart).toHaveBeenCalledWith("shop-chain");
    const card = screen.getByText("Shop bot chain").closest("article") as HTMLElement;
    await user.click(within(card).getByRole("button", { name: /Check the products/ }));
    expect(within(card).getByText("67%")).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: /Try \/start/ }));
    expect(within(card).getByText(/working shop bot/)).toBeInTheDocument();
    view.unmount();

    render(
      <I18nProvider locale="en" persianNumerals={false}>
        <LivingQuestPanel onStartChain={onStart} />
      </I18nProvider>,
    );
    const resumed = screen.getByText("Shop bot chain").closest("article") as HTMLElement;
    expect(within(resumed).getByText("100%")).toBeInTheDocument();
    await user.click(within(resumed).getByRole("button", { name: "Undo last step" }));
    expect(within(resumed).getByText("67%")).toBeInTheDocument();
  });
});
