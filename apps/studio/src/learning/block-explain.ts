import { CORE_BLOCKS, getBlockDefinition, type BlockPart } from "@botforge/blocks";

import type { Messages } from "../i18n";

export interface BlockExplanation {
  type: string;
  name: string;
  description: string;
  example: string;
  mistake: string;
  lesson: string;
  related: string[];
  relatedTypes: string[];
  category: string;
  categoryLabel: string;
  dangerous: boolean;
}

interface BlockLocaleText {
  name: string;
  description: string;
  sentence: string;
  defaults?: Record<string, string>;
  options?: Record<string, string>;
}

function sampleForSocket(socket: string, messages: Messages): string {
  const sample = messages.learning.sample as unknown as Record<string, string>;
  return sample[socket] ?? "";
}

function partValue(part: BlockPart, text: BlockLocaleText, messages: Messages): string {
  switch (part.kind) {
    case "field-text":
      return text.defaults?.[part.name] ?? messages.learning.sample.text;
    case "field-number":
      return text.defaults?.[part.name] ?? messages.learning.sample.number;
    case "field-dropdown": {
      const chosen = text.defaults?.[part.name] ?? part.options[0]?.value ?? "";
      const option = part.options.find((candidate) => candidate.value === chosen);
      return option ? (text.options?.[option.labelKey] ?? chosen) : chosen;
    }
    case "input-value":
      return sampleForSocket(part.socket, messages);
    default:
      return "";
  }
}

export function fillBlockSentence(
  type: string,
  messages: Messages,
  overrideParts?: Record<string, string>,
): string {
  const definition = getBlockDefinition(type);
  const blocks = messages.blocks as unknown as Record<string, BlockLocaleText>;
  const text = blocks[type];
  if (!definition || !text) {
    return "";
  }
  let sentence = text.sentence;
  (definition.parts ?? []).forEach((part, index) => {
    const value = overrideParts?.[`%${index + 1}`] ?? partValue(part, text, messages);
    sentence = sentence.replaceAll(`%${index + 1}`, value);
  });
  return sentence;
}

export function explainBlock(type: string, messages: Messages): BlockExplanation | null {
  const definition = getBlockDefinition(type);
  const blocks = messages.blocks as unknown as Record<string, BlockLocaleText>;
  const text = blocks[type];
  if (!definition || !text) {
    return null;
  }
  const categories = messages.blockCategories as unknown as Record<string, string>;
  const categoryHelp = messages.learning.categoryHelp as unknown as Record<string, string>;
  const relatedDefinitions = CORE_BLOCKS.filter(
    (block) => block.category === definition.category && block.type !== type,
  ).slice(0, 4);
  const related = relatedDefinitions.map((block) => blocks[block.type]?.name ?? block.type);
  const dangerous = definition.dangerous === true;
  return {
    type,
    name: text.name,
    description: text.description,
    example: fillBlockSentence(type, messages) || text.description,
    mistake: dangerous
      ? `${messages.learning.blockCommonMistake} ${messages.learning.dangerousHint}`
      : messages.learning.blockCommonMistake,
    lesson: categoryHelp[definition.category] ?? "",
    related,
    relatedTypes: relatedDefinitions.map((block) => block.type),
    category: definition.category,
    categoryLabel: categories[definition.category] ?? definition.category,
    dangerous,
  };
}
