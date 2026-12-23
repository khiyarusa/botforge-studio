#!/usr/bin/env node
// Broken-step and plain-language gate for tutorial quests, quest chains and
// concept demos. Fails CI if a step points at a missing block/template/action.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const blockTypes = new Set(
  JSON.parse(readFileSync(join(root, "fixtures/ir/block-types.json"), "utf8")),
);
const templatesSource = readFileSync(join(root, "apps/studio/src/templates.ts"), "utf8");
const templateIds = new Set([...templatesSource.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]));
const tutorials = JSON.parse(
  readFileSync(join(root, "fixtures/tutorials/tutorials.v1.json"), "utf8"),
);
const chains = JSON.parse(
  readFileSync(join(root, "fixtures/tutorials/v5-quest-chains.json"), "utf8"),
);
const concepts = JSON.parse(
  readFileSync(join(root, "fixtures/tutorials/v5-concepts.json"), "utf8"),
);
const banned = [/\bleverage\b/i, /\butilize\b/i, /\bschema\b/i, /\bbackend\b/i, /\bwebhook\b/i];
const problems = [];

function checkText(label, text) {
  if (!text || typeof text !== "string" || text.trim().length === 0) {
    problems.push(`${label}: empty text`);
    return;
  }
  for (const pattern of banned)
    if (pattern.test(text)) problems.push(`${label}: jargon ${pattern}`);
  if (text.split(/\s+/).length > 30) problems.push(`${label}: over 30 words`);
}
function checkBilingual(label, value) {
  checkText(`${label}.en`, value?.en);
  checkText(`${label}.fa`, value?.fa);
  if (!value?.en || !value?.fa) problems.push(`${label}: missing EN/FA`);
}

const actions = new Set(["simulate_reply", "add_block"]);
for (const quest of tutorials.quests ?? []) {
  checkBilingual(`quest.${quest.id}.title`, quest.title);
  checkBilingual(`quest.${quest.id}.summary`, quest.summary);
  if (quest.templateId && !templateIds.has(quest.templateId))
    problems.push(`quest.${quest.id}: unknown template ${quest.templateId}`);
  if (!Array.isArray(quest.steps) || quest.steps.length === 0)
    problems.push(`quest.${quest.id}: no steps`);
  for (const step of quest.steps ?? []) {
    checkBilingual(`quest.${quest.id}.${step.id}.title`, step.title);
    if (step.kind === "wait" && step.action && !actions.has(step.action))
      problems.push(`quest.${quest.id}.${step.id}: unknown action ${step.action}`);
    if (step.focusBlock && !blockTypes.has(step.focusBlock))
      problems.push(`quest.${quest.id}.${step.id}: unknown block ${step.focusBlock}`);
    if (step.action === "add_block" && step.blockType && !blockTypes.has(step.blockType))
      problems.push(`quest.${quest.id}.${step.id}: unknown add block ${step.blockType}`);
    if (step.kind === "wait" && !step.command && !step.action)
      problems.push(`quest.${quest.id}.${step.id}: wait step has no action/command (dead end)`);
  }
}
for (const chain of chains.chains ?? []) {
  checkBilingual(`chain.${chain.id}.title`, chain.title);
  checkBilingual(`chain.${chain.id}.reward`, chain.reward);
  if (!templateIds.has(chain.templateId))
    problems.push(`chain.${chain.id}: unknown template ${chain.templateId}`);
  if (!Array.isArray(chain.steps) || chain.steps.length < 2)
    problems.push(`chain.${chain.id}: needs steps`);
  for (const step of chain.steps ?? []) {
    checkBilingual(`chain.${chain.id}.${step.id}.title`, step.title);
    checkBilingual(`chain.${chain.id}.${step.id}.check`, step.check);
  }
}
for (const concept of concepts.concepts ?? []) {
  checkBilingual(`concept.${concept.id}.title`, concept.title);
  checkBilingual(`concept.${concept.id}.explanation`, concept.explanation);
  checkBilingual(`concept.${concept.id}.tryIt`, concept.tryIt);
  if (!blockTypes.has(concept.blockType))
    problems.push(`concept.${concept.id}: unknown block ${concept.blockType}`);
  if (!Array.isArray(concept.frames) || concept.frames.length < 2)
    problems.push(`concept.${concept.id}: needs frames`);
  (concept.frames ?? []).forEach((frame, index) =>
    checkBilingual(`concept.${concept.id}.frame${index}`, frame),
  );
}
const report = {
  ok: problems.length === 0,
  quests: tutorials.quests?.length ?? 0,
  chains: chains.chains?.length ?? 0,
  concepts: concepts.concepts?.length ?? 0,
  problems,
};
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
