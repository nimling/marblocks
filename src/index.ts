import { createBlockEngine } from "./engine/BlockEngine";
import type { EditorConfig } from "./engine/config";
import type { MarDocument } from "./model/types";
import { marBlockEditorDefaultCommands } from "./commands/slashCommands";
import "./blockedit.css";

export interface CreateBlockEditorOptions extends EditorConfig {
  content?: MarDocument | string;
  editable?: boolean;
}

export const createBlockEditor = (opts: CreateBlockEditorOptions = {}) => {
  const { content, editable, ...config } = opts;
  if (!config.slashCommands) config.slashCommands = marBlockEditorDefaultCommands;
  return createBlockEngine(content ?? "", config, editable ?? true);
};

export * from "./core";
export * from "./engine/BlockEngine";
export * from "./engine/config";
export * from "./commands";
export * from "./commands/slashCommands";
export * from "./collab/awareness";
export * from "./collab/diff";
export * from "./collab/provider";
export * from "./collab/yBinding";
export * from "./collab/yDoc";
export * from "./inputAnswers";
export * from "./interaction/blockOptions";
export * from "./interaction/dom";
export * from "./interaction/dropTarget";
export * from "./interaction/useBlockDrag";
export * from "./interaction/useBlockHover";
export * from "./interaction/useBlockMore";
export * from "./interaction/useBlockSelect";
export * from "./interaction/useMention";
export * from "./interaction/useSuggest";
export * from "./render/BlockTree";
export * from "./render/InlineRenderer";
export * from "./render/MarBlockEditText";
export * from "./render/views/registry";
export * from "./render/views/nodeViewBridge";
export { default as RemoteCursors } from "./render/RemoteCursors.vue";
export { default as MarBlockEditor } from "./components/MarBlockEditor";
export { default as MarBlockReader } from "./components/MarBlockReader";
