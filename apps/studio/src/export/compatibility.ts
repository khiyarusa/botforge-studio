import { CORE_BLOCKS } from "@botforge/blocks";

export type ExportLanguage = "python" | "typescript" | "rust";

export const EXPORT_LANGUAGES: readonly ExportLanguage[] = ["python", "typescript", "rust"];

const SUPPORTED: Record<ExportLanguage, ReadonlySet<string>> = {
  python: new Set(CORE_BLOCKS.map((block) => block.type)),
  typescript: new Set(CORE_BLOCKS.map((block) => block.type)),
  rust: new Set(CORE_BLOCKS.map((block) => block.type)),
};

export function isBlockSupported(language: ExportLanguage, blockType: string): boolean {
  return SUPPORTED[language].has(blockType);
}

export function blockSupportRow(blockType: string): Record<ExportLanguage, boolean> {
  return {
    python: isBlockSupported("python", blockType),
    typescript: isBlockSupported("typescript", blockType),
    rust: isBlockSupported("rust", blockType),
  };
}
