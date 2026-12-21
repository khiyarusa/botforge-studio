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
  DEFAULT_TRUSTED_PLUGIN_KEYS,
  MAX_PLUGIN_BLOCKS,
  MAX_PLUGIN_BODY_STEPS,
  MAX_PLUGIN_THEMES,
  MAX_PLUGIN_TUTORIAL_PACKS,
  MAX_PLUGIN_TUTORIAL_STEPS,
  PLUGIN_FORMAT,
  PLUGIN_FORMAT_V2,
  PLUGIN_SDK_API_VERSION,
  PLUGIN_THEME_COLOR_KEYS,
  PLUGIN_V1_DEPRECATION,
  SUPPORTED_PLUGIN_FORMATS,
  canonicalPluginPayload,
  localizedPluginText,
  pluginBlockDefinitions,
  pluginDeprecationNotice,
  pluginLocaleEntries,
  validatePluginManifest,
  verifyPluginSignature,
} from "./plugins";
export type {
  BuiltinPack,
  CommunityBlockManifest,
  LocalizedText,
  PluginFormat,
  PluginHelperBlock,
  PluginLocaleEntry,
  PluginMacroBlock,
  PluginManifest,
  PluginSignature,
  PluginSignatureStatus,
  PluginTheme,
  PluginThemeColorKey,
  PluginThemePalette,
  PluginTutorialPack,
  PluginTutorialStep,
  PluginValidationResult,
} from "./plugins";
