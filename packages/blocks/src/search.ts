/**
 * Normalize Persian/Arabic characters and Latin case so simple-sentence search
 * works the same way for Persian and English queries.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/\u200c/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export interface BlockSearchText {
  name: string;
  description: string;
  keywords?: string;
}

export interface BlockSearchMatch<T> {
  block: T;
  score: number;
}

export function searchBlocks<T>(
  blocks: readonly T[],
  query: string,
  textFor: (block: T) => BlockSearchText,
): T[] {
  const normalizedQuery = normalizeSearchText(query);

  if (!normalizedQuery) {
    return [...blocks];
  }

  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const matches: Array<BlockSearchMatch<T>> = [];

  for (const block of blocks) {
    const text = textFor(block);
    const name = normalizeSearchText(text.name);
    const description = normalizeSearchText(text.description);
    const keywords = normalizeSearchText(text.keywords ?? "");
    const haystack = `${name} ${description} ${keywords}`;

    if (!tokens.every((token) => haystack.includes(token))) {
      continue;
    }

    let score = 1;
    if (name === normalizedQuery) {
      score += 30;
    } else if (name.startsWith(normalizedQuery)) {
      score += 20;
    } else if (name.includes(normalizedQuery)) {
      score += 10;
    }
    if (keywords.includes(normalizedQuery)) {
      score += 5;
    }
    if (description.includes(normalizedQuery)) {
      score += 2;
    }

    matches.push({ block, score });
  }

  return matches.sort((first, second) => second.score - first.score).map((match) => match.block);
}
