import type { IrBlock, ProjectIr } from "../ir/types";

export interface ReusableFunction {
  id: string;
  name: string;
  blockIds: string[];
}

export interface RefactorResult {
  ir: ProjectIr;
  changed: boolean;
  message: { en: string; fa: string };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function variableNameFields(): readonly string[] {
  return ["name"];
}

export function findVariableUsages(ir: ProjectIr, name: string): IrBlock[] {
  return ir.blocks.filter((block) =>
    variableNameFields().some((field) => block.fields?.[field] === name),
  );
}

export function renameVariable(ir: ProjectIr, oldName: string, newName: string): RefactorResult {
  const trimmed = newName.trim();
  if (trimmed.length === 0 || trimmed.length > 40) {
    return {
      ir,
      changed: false,
      message: {
        en: "Pick a short name with 1-40 letters.",
        fa: "یک اسم کوتاه ۱ تا ۴۰ حرفی انتخاب کن.",
      },
    };
  }
  if (oldName === trimmed) {
    return {
      ir,
      changed: false,
      message: { en: "The name is already used.", fa: "این اسم همین حالا استفاده می‌شود." },
    };
  }
  const next = clone(ir);
  let changed = false;
  for (const block of next.blocks) {
    if (block.fields && block.fields.name === oldName) {
      block.fields.name = trimmed;
      changed = true;
    }
  }
  return {
    ir: changed ? next : ir,
    changed,
    message: changed
      ? { en: "Renamed everywhere in one undo step.", fa: "همه‌جا با یک قدم برگشت‌پذیر عوض شد." }
      : { en: "No block used that name.", fa: "هیچ بلوکی از این اسم استفاده نمی‌کرد." },
  };
}

export function duplicateWithRename(
  ir: ProjectIr,
  blockIds: readonly string[],
  suffix = "copy",
): RefactorResult {
  const wanted = new Set(blockIds);
  if (wanted.size === 0) {
    return {
      ir,
      changed: false,
      message: { en: "Pick at least one block.", fa: "حداقل یک بلوک انتخاب کن." },
    };
  }
  const next = clone(ir);
  const existing = new Set(next.blocks.map((block) => block.id));
  const idMap = new Map<string, string>();
  for (const id of blockIds) {
    let candidate = `${id}-${suffix}`;
    let counter = 2;
    while (existing.has(candidate) || idMap.has(candidate)) {
      candidate = `${id}-${suffix}-${counter}`;
      counter += 1;
    }
    idMap.set(id, candidate);
    existing.add(candidate);
  }
  const copies: IrBlock[] = [];
  for (const block of ir.blocks) {
    if (!wanted.has(block.id)) continue;
    const copy = clone(block);
    copy.id = idMap.get(block.id)!;
    if (copy.next && idMap.has(copy.next)) copy.next = idMap.get(copy.next);
    if (copy.inputs) {
      for (const [key, target] of Object.entries(copy.inputs)) {
        if (idMap.has(target)) copy.inputs[key] = idMap.get(target)!;
      }
    }
    if (copy.statements) {
      for (const [key, target] of Object.entries(copy.statements)) {
        if (idMap.has(target)) copy.statements[key] = idMap.get(target)!;
      }
    }
    copies.push(copy);
  }
  next.blocks.push(...copies);
  return {
    ir: next,
    changed: copies.length > 0,
    message: {
      en: "Duplicated with fresh ids in one undo step.",
      fa: "با شناسه تازه در یک قدم کپی شد.",
    },
  };
}

export function extractReusableFunction(
  ir: ProjectIr,
  blockIds: readonly string[],
  name: string,
): RefactorResult {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return {
      ir,
      changed: false,
      message: {
        en: "Give the reusable function a name.",
        fa: "یک اسم برای تابع قابل‌استفاده بگذار.",
      },
    };
  }
  const selected = ir.blocks
    .filter((block) => blockIds.includes(block.id))
    .map((block) => block.id);
  if (selected.length === 0) {
    return {
      ir,
      changed: false,
      message: { en: "Pick blocks to reuse.", fa: "بلوک‌هایی برای استفاده دوباره انتخاب کن." },
    };
  }
  const next = clone(ir) as ProjectIr & { reusableFunctions?: ReusableFunction[] };
  const existing = next.reusableFunctions ?? [];
  const fn: ReusableFunction = {
    id: `fn-${existing.length + 1}`,
    name: trimmed,
    blockIds: selected,
  };
  next.reusableFunctions = [...existing.filter((item) => item.name !== trimmed), fn];
  return {
    ir: next,
    changed: true,
    message: {
      en: "Saved as a reusable function. The blocks still run the same way.",
      fa: "به‌عنوان تابع قابل‌استفاده ذخیره شد. بلوک‌ها همان‌طور اجرا می‌شوند.",
    },
  };
}

export function reusableFunctions(ir: ProjectIr): ReusableFunction[] {
  return (
    (ir as ProjectIr & { reusableFunctions?: ReusableFunction[] }).reusableFunctions ?? []
  ).map((item) => ({ ...item, blockIds: [...item.blockIds] }));
}
