import chainData from "../../../../fixtures/tutorials/v5-quest-chains.json";
import conceptData from "../../../../fixtures/tutorials/v5-concepts.json";
import { getBlockDefinition } from "@botforge/blocks";
import { isTemplateId } from "../templates";

export interface BilingualText {
  en: string;
  fa: string;
}

export interface QuestChainStep {
  id: string;
  title: BilingualText;
  check: BilingualText;
}

export interface QuestChain {
  id: string;
  templateId: string;
  title: BilingualText;
  reward: BilingualText;
  steps: QuestChainStep[];
}

export interface ChainProgress {
  chainId: string;
  projectId: string;
  completedSteps: string[];
  checkpoints: string[];
  completed: boolean;
  updatedAt: string;
}

export interface ConceptDemo {
  id: string;
  blockType: string;
  title: BilingualText;
  explanation: BilingualText;
  frames: BilingualText[];
  tryIt: BilingualText;
}

export const QUEST_CHAINS = chainData.chains as QuestChain[];
export const CONCEPT_DEMOS = conceptData.concepts as ConceptDemo[];
export const CHAIN_PROGRESS_KEY = "botforge.v5.quest-chains.v1";

export function getQuestChain(id: string): QuestChain | undefined {
  return QUEST_CHAINS.find((chain) => chain.id === id);
}

export function getConceptDemo(id: string): ConceptDemo | undefined {
  return CONCEPT_DEMOS.find((concept) => concept.id === id);
}

export function validateQuestChains(chains: readonly QuestChain[] = QUEST_CHAINS): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const chain of chains) {
    if (ids.has(chain.id)) problems.push(`duplicate chain ${chain.id}`);
    ids.add(chain.id);
    if (!isTemplateId(chain.templateId))
      problems.push(`${chain.id}: unknown template ${chain.templateId}`);
    if (!chain.title.en || !chain.title.fa || !chain.reward.en || !chain.reward.fa) {
      problems.push(`${chain.id}: missing bilingual title/reward`);
    }
    if (chain.steps.length < 1) problems.push(`${chain.id}: no steps`);
    const stepIds = new Set<string>();
    for (const step of chain.steps) {
      if (stepIds.has(step.id)) problems.push(`${chain.id}: duplicate step ${step.id}`);
      stepIds.add(step.id);
      if (!step.title.en || !step.title.fa || !step.check.en || !step.check.fa) {
        problems.push(`${chain.id}.${step.id}: missing bilingual copy`);
      }
    }
  }
  return problems;
}

export function validateConcepts(concepts: readonly ConceptDemo[] = CONCEPT_DEMOS): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const concept of concepts) {
    if (ids.has(concept.id)) problems.push(`duplicate concept ${concept.id}`);
    ids.add(concept.id);
    if (!getBlockDefinition(concept.blockType))
      problems.push(`${concept.id}: unknown block ${concept.blockType}`);
    if (!concept.title.en || !concept.title.fa) problems.push(`${concept.id}: title parity`);
    if (!concept.explanation.en || !concept.explanation.fa)
      problems.push(`${concept.id}: explanation parity`);
    if (!concept.tryIt.en || !concept.tryIt.fa) problems.push(`${concept.id}: tryIt parity`);
    if (concept.frames.length < 2) problems.push(`${concept.id}: needs demo frames`);
    for (const frame of concept.frames) {
      if (!frame.en || !frame.fa) problems.push(`${concept.id}: frame parity`);
    }
  }
  return problems;
}

export function loadChainProgress(): Record<string, ChainProgress> {
  try {
    if (typeof window === "undefined") return {};
    const raw = window.localStorage.getItem(CHAIN_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const result: Record<string, ChainProgress> = {};
    for (const [chainId, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!getQuestChain(chainId) || !value || typeof value !== "object") continue;
      const record = value as Record<string, unknown>;
      if (typeof record.projectId !== "string" || record.projectId.length === 0) continue;
      const chain = getQuestChain(chainId)!;
      const stepIds = new Set(chain.steps.map((step) => step.id));
      result[chainId] = {
        chainId,
        projectId: record.projectId,
        completedSteps: Array.isArray(record.completedSteps)
          ? [
              ...new Set(
                record.completedSteps.filter(
                  (id): id is string => typeof id === "string" && stepIds.has(id),
                ),
              ),
            ]
          : [],
        checkpoints: Array.isArray(record.checkpoints)
          ? [
              ...new Set(
                record.checkpoints.filter(
                  (id): id is string => typeof id === "string" && stepIds.has(id),
                ),
              ),
            ]
          : [],
        completed: record.completed === true,
        updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : "",
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function saveChainProgress(progress: Record<string, ChainProgress>): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(CHAIN_PROGRESS_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

function progress(chainId: string, projectId: string, base?: ChainProgress): ChainProgress {
  return (
    base ?? {
      chainId,
      projectId,
      completedSteps: [],
      checkpoints: [],
      completed: false,
      updatedAt: new Date().toISOString(),
    }
  );
}

export function startChain(chainId: string, projectId: string): Record<string, ChainProgress> {
  const chain = getQuestChain(chainId);
  const all = loadChainProgress();
  if (!chain) return all;
  const next = progress(chainId, projectId);
  next.completedSteps = [chain.steps[0]!.id];
  next.checkpoints = [chain.steps[0]!.id];
  next.updatedAt = new Date().toISOString();
  all[chainId] = next;
  saveChainProgress(all);
  return all;
}

export function markChainStep(chainId: string, stepId: string): Record<string, ChainProgress> {
  const chain = getQuestChain(chainId);
  const all = loadChainProgress();
  const current = all[chainId];
  if (!chain || !current || !chain.steps.some((step) => step.id === stepId)) return all;
  if (!current.completedSteps.includes(stepId)) current.completedSteps.push(stepId);
  if (!current.checkpoints.includes(stepId)) current.checkpoints.push(stepId);
  current.completed = chain.steps.every((step) => current.completedSteps.includes(step.id));
  current.updatedAt = new Date().toISOString();
  all[chainId] = { ...current };
  saveChainProgress(all);
  return all;
}

export function undoChainStep(chainId: string): Record<string, ChainProgress> {
  const all = loadChainProgress();
  const current = all[chainId];
  if (!current || current.completedSteps.length <= 1) return all;
  current.completedSteps = current.completedSteps.slice(0, -1);
  current.checkpoints = current.checkpoints.filter((id) => current.completedSteps.includes(id));
  current.completed = false;
  current.updatedAt = new Date().toISOString();
  all[chainId] = { ...current };
  saveChainProgress(all);
  return all;
}

export function chainPercent(chain: QuestChain, value?: ChainProgress): number {
  const done = value?.completedSteps.length ?? 0;
  return Math.round((Math.min(done, chain.steps.length) / chain.steps.length) * 100);
}
