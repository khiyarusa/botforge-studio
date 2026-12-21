import game2dDemoTemplate from "../../../fixtures/templates/game2d-demo.json";
import adminConsoleTemplate from "../../../fixtures/templates/admin-console.json";
import pollMakerTemplate from "../../../fixtures/templates/poll-maker.json";
import feedbackBoxTemplate from "../../../fixtures/templates/feedback-box.json";
import miniAppGameTemplate from "../../../fixtures/templates/mini-app-game.json";
import automationDemoTemplate from "../../../fixtures/templates/automation-demo.json";
import discordAlertsTemplate from "../../../fixtures/templates/discord-alerts.json";
import appointmentTemplate from "../../../fixtures/templates/appointment.json";
import channelTemplate from "../../../fixtures/templates/channel.json";
import aiAssistantTemplate from "../../../fixtures/templates/ai-assistant.json";
import echoTemplate from "../../../fixtures/templates/echo.json";
import miniShopTemplate from "../../../fixtures/templates/mini-shop.json";
import reminderTemplate from "../../../fixtures/templates/reminder.json";
import apiHubTemplate from "../../../fixtures/templates/api-hub.json";
import contestTemplate from "../../../fixtures/templates/contest.json";
import groupTemplate from "../../../fixtures/templates/group.json";
import quizGameTemplate from "../../../fixtures/templates/quiz-game.json";
import scoreGameTemplate from "../../../fixtures/templates/score-game.json";
import shopStoreTemplate from "../../../fixtures/templates/shop-store.json";
import shopTemplate from "../../../fixtures/templates/shop.json";
import supportTemplate from "../../../fixtures/templates/support.json";
import welcomeTemplate from "../../../fixtures/templates/welcome.json";

import type { IrBlock, ProjectIr } from "./ir/types";

export const TEMPLATE_IDS = [
  "welcome",
  "shop",
  "support",
  "group",
  "channel",
  "appointment",
  "contest",
  "score-game",
  "quiz-game",
  "shop-store",
  "ai-assistant",
  "api-hub",
  "echo",
  "reminder",
  "mini-shop",
  "discord-alerts",
  "automation-demo",
  "game2d-demo",
  "mini-app-game",
  "admin-console",
  "poll-maker",
  "feedback-box",
] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

const TEMPLATE_IR: Record<TemplateId, ProjectIr> = {
  welcome: welcomeTemplate as ProjectIr,
  shop: shopTemplate as ProjectIr,
  support: supportTemplate as ProjectIr,
  group: groupTemplate as ProjectIr,
  channel: channelTemplate as ProjectIr,
  appointment: appointmentTemplate as ProjectIr,
  contest: contestTemplate as ProjectIr,
  "score-game": scoreGameTemplate as ProjectIr,
  "quiz-game": quizGameTemplate as ProjectIr,
  "shop-store": shopStoreTemplate as ProjectIr,
  "ai-assistant": aiAssistantTemplate as ProjectIr,
  "api-hub": apiHubTemplate as ProjectIr,
  echo: echoTemplate as ProjectIr,
  reminder: reminderTemplate as ProjectIr,
  "mini-shop": miniShopTemplate as ProjectIr,
  "discord-alerts": discordAlertsTemplate as unknown as ProjectIr,
  "automation-demo": automationDemoTemplate as unknown as ProjectIr,
  "game2d-demo": game2dDemoTemplate as unknown as ProjectIr,
  "mini-app-game": miniAppGameTemplate as unknown as ProjectIr,
  "admin-console": adminConsoleTemplate as unknown as ProjectIr,
  "poll-maker": pollMakerTemplate as unknown as ProjectIr,
  "feedback-box": feedbackBoxTemplate as unknown as ProjectIr,
};

export function isTemplateId(value: string): value is TemplateId {
  return (TEMPLATE_IDS as readonly string[]).includes(value);
}

export function templateDatabase(templateId: string): ProjectIr["database"] {
  const ir = templateIr(templateId);
  return ir?.database;
}

export function templateMiniApp(templateId: string): ProjectIr["miniApp"] {
  const ir = templateIr(templateId);
  return ir?.miniApp;
}

export function templateIr(templateId: string): ProjectIr | null {
  if (!isTemplateId(templateId)) {
    return null;
  }
  const ir = TEMPLATE_IR[templateId];
  return JSON.parse(JSON.stringify(ir)) as ProjectIr;
}

function blockState(
  block: IrBlock,
  byId: Map<string, IrBlock>,
  seen: Set<string>,
): Record<string, unknown> | null {
  if (seen.has(block.id)) {
    return null;
  }
  seen.add(block.id);

  const state: Record<string, unknown> = {
    type: block.type,
    id: block.id,
  };
  if (block.fields && Object.keys(block.fields).length > 0) {
    state.fields = { ...block.fields };
  }

  const inputs: Record<string, { block: Record<string, unknown> }> = {};
  for (const [name, targetId] of Object.entries(block.inputs ?? {})) {
    const child = byId.get(targetId);
    const childState = child ? blockState(child, byId, seen) : null;
    if (childState) {
      inputs[name] = { block: childState };
    }
  }
  for (const [name, targetId] of Object.entries(block.statements ?? {})) {
    const child = byId.get(targetId);
    const childState = child ? blockState(child, byId, seen) : null;
    if (childState) {
      inputs[name] = { block: childState };
    }
  }
  if (Object.keys(inputs).length > 0) {
    state.inputs = inputs;
  }

  if (block.next) {
    const nextBlock = byId.get(block.next);
    const nextState = nextBlock ? blockState(nextBlock, byId, seen) : null;
    if (nextState) {
      state.next = { block: nextState };
    }
  }

  return state;
}

/**
 * Converts a template IR into a serialized Blockly workspace state that the
 * editor can load directly. Only blocks are used; no hand-written code.
 */
export function irToWorkspaceState(ir: ProjectIr): Record<string, unknown> {
  const byId = new Map(ir.blocks.map((block) => [block.id, block]));
  const referenced = new Set<string>();
  for (const block of ir.blocks) {
    for (const target of Object.values(block.inputs ?? {})) {
      referenced.add(target);
    }
    for (const target of Object.values(block.statements ?? {})) {
      referenced.add(target);
    }
    if (block.next) {
      referenced.add(block.next);
    }
  }

  const roots = ir.blocks.filter((block) => !referenced.has(block.id));
  const seen = new Set<string>();
  const topBlocks: Array<Record<string, unknown>> = [];
  roots.forEach((root, index) => {
    const state = blockState(root, byId, seen);
    if (!state) {
      return;
    }
    topBlocks.push({
      ...state,
      x: 48 + (index % 2) * 380,
      y: 40 + Math.floor(index / 2) * 300,
    });
  });

  return {
    blocks: {
      languageVersion: 0,
      blocks: topBlocks,
    },
  };
}

export function templateWorkspaceState(templateId: string): Record<string, unknown> {
  const ir = templateIr(templateId);
  if (!ir) {
    return { blocks: { languageVersion: 0, blocks: [] } };
  }
  return irToWorkspaceState(ir);
}
