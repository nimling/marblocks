export { default as MarBlockEditor } from "./components/MarBlockEditor";
export {
  registerBlockEditView,
  resolveBlockEditView,
  hasBlockEditView,
  type BlockEditViewDef,
} from "./components/MarBlockEditor";
export { default as MarBlockReader } from "./components/MarBlockReader";
export {
  readerContext,
  registerBlockView,
  registerBlockViews,
  loadBlockViews,
  type BlockViewsSource,
  registerBlockPart,
  resolveBlockPart,
  hasBlockView,
  type BlockReaderContext,
  type MarBlockReaderMention,
  type BlockViewDef,
  type BlockPartDef,
  type BlockPartType,
} from "./components/MarBlockReader";
export { portal } from "./utils/portal";
export { createBlockEditor, createMountedEngine, type CreateBlockEditorOptions } from "@/engine/editor";
export { createBlockEngine, type BlockEngine } from "@/engine/BlockEngine";
export type { BlockOptionsSpec, EditorConfig, EditorOverlay, SlashCommand, SlashCommandSpec, SlashEntry, SlashMenu, SlashMenuSpec } from "@/engine/config";
export { signal, type Signal } from "@/engine/signal";
export { loadFormats, registerFormat, getFormat, hasFormat, formatNames, type MarFormat, type MarFormatSource } from "@/formats";
export { marDocumentFromJson, marDocumentToJson } from "@/serialize/json";
export { loadBlockPlugins, registerBlockPlugin, type MarBlockPlugin } from "@/plugins";
export type {
  MarBlock,
  MarContentType,
  MarDocument,
  MarBlockForm,
  MarDocumentOptions,
  MarDocumentType,
} from "@/model/types";
export type {
  MarBlockGuard,
  MarGuardedBlock,
  MarBlockHeadingNumbering,
  MarBlockLinkPreview,
  MarCountdownLabels,
  MarPollData,
} from "@/types/marBlockEditor.types";
export * from "@/interaction/editorSurface";
export * from "@/interaction/useBlockDrag";
export * from "@/interaction/useBlockHover";
export * from "@/interaction/useBlockMore";
export * from "@/interaction/useBlockSelect";
export * from "@/interaction/useMention";
export * from "@/interaction/useSuggest";
export type { CollabUser, RemotePeer, RemoteSelection } from "@/collab/peers";
export type { MountedCollab } from "@/engine/editor";
