export { BLOCK_CATEGORIES, CORE_BLOCKS, getBlockDefinition, getBlocksByCategory } from "./catalog";
export { normalizeSearchText, searchBlocks } from "./search";
export type { BlockSearchMatch, BlockSearchText } from "./search";
export {
  BLOCK_CATEGORY_IDS,
  SOCKET_TYPES,
  canConnectSockets,
  connectionProblemForChecks,
  socketCheck,
  socketFromCheck,
} from "./types";
export type {
  BlockCategoryId,
  BlockDefinition,
  BlockPart,
  ConnectionProblem,
  DropdownOption,
  SocketType,
  StatementInputDef,
} from "./types";

export const BLOCKS_PACKAGE_VERSION = "0.1.0";

export {
  BUILTIN_PACKS,
  MAX_PLUGIN_BLOCKS,
  MAX_PLUGIN_BODY_STEPS,
  PLUGIN_FORMAT,
  localizedPluginText,
  pluginBlockDefinitions,
  pluginLocaleEntries,
  validatePluginManifest,
} from "./plugins";
export type {
  BuiltinPack,
  CommunityBlockManifest,
  LocalizedText,
  PluginHelperBlock,
  PluginLocaleEntry,
  PluginMacroBlock,
  PluginManifest,
  PluginValidationResult,
} from "./plugins";
