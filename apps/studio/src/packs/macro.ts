import type { CommunityBlockManifest, PluginManifest } from "@botforge/blocks";

import type { IrBlock, IrFieldValue, ProjectIr } from "../ir/types";

interface MacroExpansion {
  entryId: string;
  blocks: IrBlock[];
}

function expandMacroBlock(macro: CommunityBlockManifest, instance: IrBlock): MacroExpansion {
  const prefix = `${instance.id}__plugin_`;
  const helperIds = new Map<string, string>();
  const bodyIds = new Map<string, string>();
  for (const helper of macro.helpers) {
    helperIds.set(helper.id, `${prefix}${helper.id}`);
  }
  for (const entry of macro.body) {
    bodyIds.set(entry.id, `${prefix}${entry.id}`);
  }

  const resolveTarget = (reference: string): string | undefined => {
    if (reference.startsWith("$")) {
      return instance.inputs?.[reference.slice(1)];
    }
    if (reference.startsWith("#")) {
      const key = reference.slice(1);
      return helperIds.get(key) ?? bodyIds.get(key);
    }
    return undefined;
  };

  const expanded: IrBlock[] = [];
  for (const helper of macro.helpers) {
    const block: IrBlock = {
      id: helperIds.get(helper.id)!,
      type: helper.type,
    };
    if (helper.fields && Object.keys(helper.fields).length > 0) {
      block.fields = { ...helper.fields };
    }
    expanded.push(block);
  }

  for (const [index, entry] of macro.body.entries()) {
    const block: IrBlock = {
      id: bodyIds.get(entry.id)!,
      type: entry.type,
    };
    if (entry.fields && Object.keys(entry.fields).length > 0) {
      const fields: Record<string, IrFieldValue> = {};
      for (const [fieldName, value] of Object.entries(entry.fields)) {
        if (typeof value === "string" && value.startsWith("$")) {
          const macroField = instance.fields?.[value.slice(1)];
          if (macroField !== undefined) {
            fields[fieldName] = macroField;
          }
        } else {
          fields[fieldName] = value;
        }
      }
      if (Object.keys(fields).length > 0) {
        block.fields = fields;
      }
    }
    if (entry.inputs && Object.keys(entry.inputs).length > 0) {
      const inputs: Record<string, string> = {};
      for (const [inputName, reference] of Object.entries(entry.inputs)) {
        const target = resolveTarget(reference);
        if (target) {
          inputs[inputName] = target;
        }
      }
      if (Object.keys(inputs).length > 0) {
        block.inputs = inputs;
      }
    }
    let next: string | undefined;
    if (entry.next === "$next") {
      next = instance.next;
    } else if (entry.next?.startsWith("#")) {
      next = resolveTarget(entry.next);
    } else if (index < macro.body.length - 1) {
      next = bodyIds.get(macro.body[index + 1]!.id);
    } else {
      next = instance.next;
    }
    if (next) {
      block.next = next;
    }
    expanded.push(block);
  }

  const entryId = macro.body.length > 0 ? bodyIds.get(macro.body[0]!.id)! : `${prefix}missing`;
  return { entryId, blocks: expanded };
}

export function expandPluginMacros(ir: ProjectIr, plugins: readonly PluginManifest[]): ProjectIr {
  if (plugins.length === 0) {
    return ir;
  }
  const macros = new Map<string, CommunityBlockManifest>();
  for (const plugin of plugins) {
    for (const block of plugin.blocks) {
      macros.set(block.type, block);
    }
  }
  if (!ir.blocks.some((block) => macros.has(block.type))) {
    return ir;
  }

  const expansions = new Map<string, MacroExpansion>();
  for (const block of ir.blocks) {
    const macro = macros.get(block.type);
    if (!macro) {
      continue;
    }
    try {
      expansions.set(block.id, expandMacroBlock(macro, block));
    } catch {
      // A broken plugin never crashes the core; the validator will show the issue.
    }
  }

  const entryFor = (target: string): string => expansions.get(target)?.entryId ?? target;
  const output: IrBlock[] = [];
  for (const block of ir.blocks) {
    const expansion = expansions.get(block.id);
    if (expansion) {
      output.push(...expansion.blocks);
    } else {
      output.push({
        ...block,
        ...(block.fields ? { fields: { ...block.fields } } : {}),
        ...(block.inputs ? { inputs: { ...block.inputs } } : {}),
        ...(block.statements ? { statements: { ...block.statements } } : {}),
      });
    }
  }

  return {
    ...ir,
    blocks: output.map((block) => {
      const inputEntries = Object.entries(block.inputs ?? {}).map(([name, target]) => [
        name,
        entryFor(target),
      ]);
      const statementEntries = Object.entries(block.statements ?? {}).map(([name, target]) => [
        name,
        entryFor(target),
      ]);
      const next = block.next ? entryFor(block.next) : undefined;
      const rewritten: IrBlock = {
        id: block.id,
        type: block.type,
        ...(block.fields ? { fields: { ...block.fields } } : {}),
        ...(inputEntries.length > 0 ? { inputs: Object.fromEntries(inputEntries) } : {}),
        ...(statementEntries.length > 0
          ? { statements: Object.fromEntries(statementEntries) }
          : {}),
        ...(next ? { next } : {}),
      };
      return rewritten;
    }),
  };
}
