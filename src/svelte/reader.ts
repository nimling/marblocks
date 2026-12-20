import "../styles/reader.css";

export * from "../reader/core";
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
