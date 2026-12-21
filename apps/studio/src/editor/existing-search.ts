import { normalizeSearchText } from "@botforge/blocks";

import type { IrBlock } from "../ir/types";

export interface ExistingBlockMatch {
  block: IrBlock;
  label: string;
  detail: string;
  score: number;
}

interface BlockNameLookup {
  [type: string]: { name: string; description?: string } | undefined;
}

/**
 * Searches blocks already on the canvas (including their field values) so a
 * beginner can jump to a block by typing its title or the text inside it.
 */
export function searchExistingBlocks(
  blocks: readonly IrBlock[],
  query: string,
  names: BlockNameLookup,
  limit = 5,
): ExistingBlockMatch[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return [];
  }
  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const matches: ExistingBlockMatch[] = [];

  for (const block of blocks) {
    const localized = names[block.type];
    const label = localized?.name ?? block.type;
    const fieldValues = Object.values(block.fields ?? {})
      .map((value) => String(value))
      .join(" ");
    const haystack = normalizeSearchText(
      `${label} ${block.type} ${localized?.description ?? ""} ${fieldValues} ${block.id}`,
    );
    if (!tokens.every((token) => haystack.includes(token))) {
      continue;
    }
    let score = 1;
    const normalizedLabel = normalizeSearchText(label);
    if (normalizedLabel === normalizedQuery) score += 30;
    else if (normalizedLabel.startsWith(normalizedQuery)) score += 20;
    else if (normalizedLabel.includes(normalizedQuery)) score += 10;
    else if (normalizeSearchText(fieldValues).includes(normalizedQuery)) score += 8;
    matches.push({
      block,
      label,
      detail: fieldValues.trim().length > 0 ? fieldValues.trim() : block.id,
      score,
    });
  }

  return matches.sort((first, second) => second.score - first.score).slice(0, limit);
}
