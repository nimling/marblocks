import type { BlockId, MarBlock, MarDocument } from "../model/types";
import { contentShapeOf, isTextKind } from "../model/schema";
import { childIds, updateBlock } from "../model/tree";
import { deltaText } from "../model/delta";
import { READONLY_LINK_TYPES, readonlyDisplayOf } from "../render/nodeProps";
import {
  contentOf,
  renderBlockTree,
  renderContainer,
  renderDeltaBlock,
  renderHtmlFrame,
  renderLeafBlock,
  renderReadonlyBlock,
  renderCodeFallback,
  renderTaskItem,
  type DrawEnv,
} from "../render/blocks";
import { blockHook } from "../render/nodeProps";
import type { RenderNode, RenderState, RenderTree, RenderView } from "../render/renderTypes";
import { blockAttrs, blockTag } from "../render/nodeProps";
import { createReaderEngine, type ReaderEngine } from "./engine";
import type { ReaderConfig } from "./config";

export { renderBlockTree as drawBlockTree };


export const readerEnv = (engine: ReaderEngine): DrawEnv => ({
  engine,
  editing: false,
  blockClass: () => "mar-block-edit-block",
  nest: (content: MarDocument | string) =>
    createReaderEngine(content, { ...engine.config, contentType: undefined }),
});

/** What a registered view receives from the host for a kind, from the reader's config. */
export const viewOptions = (config: ReaderConfig, kind: string): Record<string, unknown> => {
  switch (kind) {
    case "file":
      return { onOpen: (id: string) => config.openAsset?.(id) };
    case "pageBlock":
      return { onOpen: (id: string) => config.onOpenPageBlock?.(id) };
    case "article":
      return { onOpen: (id: string) => config.onOpenArticle?.(id), resolveArticle: config.resolveArticle };
    case "bookmark":
    case "linkPreview":
      return { resolve: config.resolveLinkPreview };
    case "meetingNotes":
      return {
        socketUrl: config.audioSocketUrl,
        createSocket: config.createAudioSocket,
        onOpenRecording: config.onOpenRecording,
      };
    case "poll":
      return { resolve: config.resolvePoll, vote: config.votePoll };
    case "countdown":
      return { labels: config.countdownLabels };
    default:
      return {};
  }
};

const noop = (): void => {};

/** The props a registered view is given for a block it reads: the block, no selection and nothing it can change. */
export const readViewProps = (engine: ReaderEngine, block: MarBlock): Record<string, unknown> => ({
  "data-block-id": block.id,
  class: ["mar-block-edit-block", blockHook(block).class].filter(Boolean).join(" "),
  style: blockHook(block).style || undefined,
  node: {
    id: block.id,
    type: { name: block.kind },
    options: block.options,
    edit: block.edit,
    read: block.read,
    textContent: deltaText(contentOf(block)),
  },
  selected: false,
  editable: false,
  engine,
  editor: { isEditable: false, authoring: false },
  extension: { options: viewOptions(engine.config, block.kind) },
  getPos: () => block.id,
  setText: noop,
  updateAttributes: noop,
  deleteNode: noop,
});

const readView = (engine: ReaderEngine, block: MarBlock, extra: Record<string, unknown> = {}): RenderView => ({
  type: "view",
  key: block.id,
  kind: block.kind,
  block,
  props: { ...extra, ...readViewProps(engine, block) },
});

/** Sets an option of a block for this reading only, such as a folded heading. The document the host holds is not changed. */
export const setReadOption = (engine: ReaderEngine, id: BlockId, patch: Record<string, unknown>): void => {
  engine.doc.value = updateBlock(engine.doc.value, id, (b) => ({ ...b, options: { ...b.options, ...patch } }));
};

/** Draws one block for reading, as a tree of elements, text, nested trees, registered views, icons and checkboxes. */
export const drawBlockNode = (engine: ReaderEngine, block: MarBlock, state: RenderState): RenderNode => {
  const env = readerEnv(engine);
  const shape = contentShapeOf(block);
  const hasView = state.hasView(block.kind);

  if (shape === "none" || (shape === "delta" && !isTextKind(block.kind))) {
    if (READONLY_LINK_TYPES.has(block.kind)) {
      const mode = readonlyDisplayOf(block, engine.config.readonlyDisplay);
      if (mode !== "block") return renderReadonlyBlock(block, mode);
    }
    if (hasView) return readView(engine, block, { contenteditable: "false" });
    if (block.kind === "codeBlock") return renderCodeFallback(block);
    if (block.kind === "html") return renderHtmlFrame(env, block);
    return renderLeafBlock(env, block, state);
  }

  if (shape === "delta") {
    if (hasView) return readView(engine, block);
    return renderDeltaBlock(env, block, state, () =>
      setReadOption(engine, block.id, { collapsed: !block.options.collapsed }),
    );
  }

  const childTree: RenderTree = { type: "tree", key: "content", ids: childIds(block) };
  if (block.kind === "taskItem") return renderTaskItem(env, block, childTree, noop);
  if (hasView) return readView(engine, block);
  return (
    renderContainer(env, block, childTree, state) ??
    { type: "element", tag: blockTag(block), attrs: blockAttrs(block, env.blockClass(block.id)), children: [childTree] }
  );
};
