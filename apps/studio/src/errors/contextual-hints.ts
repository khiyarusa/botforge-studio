import { getBlockDefinition } from "@botforge/blocks";
import type { SocketType } from "@botforge/blocks";

import { interpolate, type Messages } from "../i18n";
import { describeDiagnostic } from "../ir/diagnostics";
import type { Diagnostic, IrBlock, ProjectIr } from "../ir/types";

export interface ContextualHintEventDetail {
  mood: "worry" | "hint";
  message: string;
  actionLabel?: string;
  action?: () => void;
}

export const CONTEXTUAL_HINT_EVENT = "botforge:contextual-hint";
export const CONTEXTUAL_HINT_CLEAR_EVENT = "botforge:contextual-hint-clear";

export function offerContextualHint(detail: ContextualHintEventDetail): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(
    new CustomEvent<ContextualHintEventDetail>(CONTEXTUAL_HINT_EVENT, { detail }),
  );
}

export function clearContextualHint(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(CONTEXTUAL_HINT_CLEAR_EVENT));
}

export type HintActionPlan =
  | { kind: "add_starter_event" }
  | { kind: "fill_missing_input"; blockId: string; input: string; socket: SocketType }
  | { kind: "set_field"; blockId: string; field: string; value: string | number }
  | { kind: "focus_block"; blockId: string }
  | { kind: "add_helper_block"; socket: SocketType };

export interface DiagnosticHintPlan {
  key: string;
  mood: "worry" | "hint";
  message: string;
  actionLabel: string;
  plan: HintActionPlan;
}

export interface ContextualHintDisplay {
  key: string;
  mood: "worry" | "hint";
  message: string;
  actionLabel: string;
}

const FIELD_REPAIR_CODES = new Set([
  "ir.field_empty",
  "ir.field_missing",
  "ir.field_not_text",
  "ir.field_not_number",
  "ir.field_invalid_option",
  "ir.field_invalid_command",
  "ir.field_too_long",
  "ir.field_out_of_range",
]);

interface BlockLocaleLike {
  defaults?: Record<string, string>;
}

export function localizedSocket(socket: string, messages: Messages): string {
  const sockets = messages.sockets as unknown as Record<string, string>;
  return sockets[socket] ?? socket;
}

function defaultFieldValue(block: IrBlock, fieldName: string, messages: Messages): string | number {
  const definition = getBlockDefinition(block.type);
  const part = definition?.parts?.find((candidate) => candidate.name === fieldName);
  const blockLocale = (messages.blocks as unknown as Record<string, BlockLocaleLike>)[block.type];
  const localizedDefault = blockLocale?.defaults?.[fieldName];
  if (!part || part.kind === "input-value") {
    return localizedDefault ?? messages.hints.defaultText;
  }
  if (part.kind === "field-text") {
    if (fieldName === "command") {
      return localizedDefault ?? messages.hints.defaultCommand;
    }
    return localizedDefault ?? messages.hints.defaultText;
  }
  if (part.kind === "field-number") {
    const parsed = Number(localizedDefault);
    if (Number.isFinite(parsed)) {
      return Math.min(part.max ?? parsed, Math.max(part.min ?? parsed, parsed));
    }
    return Math.min(part.max ?? 1, Math.max(part.min ?? 1, part.min ?? 1));
  }
  return part.options[0]?.value ?? localizedDefault ?? "";
}

/**
 * Turns the first real validation issue into an exact, one-click hint plan.
 * It is pure so every repair path (missing event, missing input, empty or
 * invalid field, floating block) can be unit-tested without the DOM.
 */
export function buildDiagnosticHint(
  diagnostics: readonly Diagnostic[],
  ir: ProjectIr,
  messages: Messages,
): DiagnosticHintPlan | null {
  const blocksById = new Map(ir.blocks.map((block) => [block.id, block]));
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === "error");

  if (errors.length > 0) {
    const diagnostic = errors[0]!;
    const described = describeDiagnostic(diagnostic, ir, messages);
    const key = `${diagnostic.code}:${diagnostic.blockId ?? ""}:${diagnostic.input ?? ""}:${diagnostic.field ?? ""}`;

    if (diagnostic.code === "ir.missing_input" && diagnostic.blockId && diagnostic.expected) {
      return {
        key,
        mood: "worry",
        message: `${described.message} ${described.fix}`.trim(),
        actionLabel: interpolate(messages.hints.addBlock, {
          socket: localizedSocket(diagnostic.expected, messages),
        }),
        plan: {
          kind: "fill_missing_input",
          blockId: diagnostic.blockId,
          input: diagnostic.input ?? "",
          socket: diagnostic.expected as SocketType,
        },
      };
    }

    if (diagnostic.code === "ir.field_invalid_command" && diagnostic.blockId) {
      const block = blocksById.get(diagnostic.blockId);
      return {
        key,
        mood: "worry",
        message: `${described.message} ${described.fix}`.trim(),
        actionLabel: messages.hints.fixIt,
        plan: {
          kind: "set_field",
          blockId: diagnostic.blockId,
          field: diagnostic.field ?? "command",
          value: block
            ? defaultFieldValue(block, diagnostic.field ?? "command", messages)
            : messages.hints.defaultCommand,
        },
      };
    }

    if (FIELD_REPAIR_CODES.has(diagnostic.code) && diagnostic.blockId && diagnostic.field) {
      const block = blocksById.get(diagnostic.blockId);
      if (block) {
        return {
          key,
          mood: "worry",
          message: `${described.message} ${messages.hints.fixIt}`.trim(),
          actionLabel: messages.hints.fixIt,
          plan: {
            kind: "set_field",
            blockId: diagnostic.blockId,
            field: diagnostic.field,
            value: defaultFieldValue(block, diagnostic.field, messages),
          },
        };
      }
    }

    if (diagnostic.blockId) {
      return {
        key,
        mood: "worry",
        message: `${described.message} ${described.fix}`.trim(),
        actionLabel: messages.hints.showMe,
        plan: { kind: "focus_block", blockId: diagnostic.blockId },
      };
    }

    return {
      key,
      mood: "worry",
      message: `${described.message} ${described.fix}`.trim(),
      actionLabel: messages.hints.showMe,
      plan: { kind: "focus_block", blockId: "" },
    };
  }

  const missingEvent = diagnostics.find((diagnostic) => diagnostic.code === "ir.missing_event");
  if (missingEvent) {
    return {
      key: "warning:missing_event",
      mood: "hint",
      message: messages.hints.missingEvent,
      actionLabel: messages.hints.addStart,
      plan: { kind: "add_starter_event" },
    };
  }

  const floating = diagnostics.find(
    (diagnostic) => diagnostic.code === "ir.disconnected_stack" && diagnostic.blockId,
  );
  if (floating && floating.blockId) {
    const described = describeDiagnostic(floating, ir, messages);
    return {
      key: `warning:disconnected:${floating.blockId}`,
      mood: "hint",
      message: `${described.message} ${described.fix}`.trim(),
      actionLabel: messages.hints.showMe,
      plan: { kind: "focus_block", blockId: floating.blockId },
    };
  }

  return null;
}
