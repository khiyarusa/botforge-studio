import { interpolate, type Messages } from "../i18n";
import type { Diagnostic, ProjectIr } from "./types";

export interface DiagnosticDescription {
  title: string;
  message: string;
  fix: string;
  where: string;
}

function formatTerm(value: string | undefined, messages: Messages): string {
  if (value === undefined) {
    return "";
  }

  const blocks = messages.blocks as unknown as Record<string, { name: string }>;
  if (Object.prototype.hasOwnProperty.call(blocks, value)) {
    return blocks[value]?.name ?? value;
  }

  const terms = messages.validation.terms as unknown as Record<string, string>;
  if (Object.prototype.hasOwnProperty.call(terms, value)) {
    return terms[value] ?? value;
  }

  const sockets = messages.sockets as unknown as Record<string, string>;
  if (Object.prototype.hasOwnProperty.call(sockets, value)) {
    return sockets[value] ?? value;
  }

  return value;
}

interface CodeTemplate {
  message: string;
  fix: string;
}

export function describeDiagnostic(
  diagnostic: Diagnostic,
  ir: ProjectIr,
  messages: Messages,
): DiagnosticDescription {
  const codes = messages.validation.codes as unknown as Record<string, CodeTemplate>;
  const template = codes[diagnostic.code] ?? codes["ir.internal_error"];
  const params: Record<string, string> = {
    field: formatTerm(diagnostic.field, messages),
    input: formatTerm(diagnostic.input, messages),
    expected: formatTerm(diagnostic.expected, messages),
    found: formatTerm(diagnostic.found, messages),
  };

  const block = diagnostic.blockId
    ? ir.blocks.find((candidate) => candidate.id === diagnostic.blockId)
    : undefined;
  const blockName = block
    ? ((messages.blocks as unknown as Record<string, { name: string }>)[block.type]?.name ??
      block.type)
    : messages.validation.blockFallback;

  const where = diagnostic.blockId
    ? interpolate(messages.validation.whereBlock, {
        name: blockName,
        id: diagnostic.blockId,
      })
    : messages.validation.whereProject;

  return {
    title:
      diagnostic.severity === "error"
        ? messages.validation.errorTitle
        : messages.validation.warningTitle,
    message: interpolate(template?.message ?? diagnostic.code, params),
    fix: interpolate(template?.fix ?? "", params),
    where,
  };
}
