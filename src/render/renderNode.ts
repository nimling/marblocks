import type { BlockId, MarBlock } from "../model/types";
import type { ReaderEngine } from "../reader/engine";
import { createBlockEngine, type BlockEngine } from "../engine/BlockEngine";
import { sourceTurn } from "../engine/hostData";
import { contentShapeOf, isTextKind } from "../model/schema";
import { childIds, updateBlock, removeBlock, locate } from "../model/tree";
import { deltaText, textOp } from "../model/delta";
import { addColumn, addRow, deleteColumn, deleteRow } from "../ops/table";
import {
  blockTag,
  blockAttrs,
  blockClass,
  blockHook,
  isBlockSelected,
  READONLY_LINK_TYPES,
  readonlyDisplayOf,
} from "./nodeProps";
import {
  guardedDrawn as drawnGuarded,
  renderCodeFallback,
  renderBlockTree,
  renderContainer,
  renderDeltaBlock,
  renderLeafBlock,
  renderReadonlyBlock,
  renderTaskItem,
  contentOf,
  type DrawEnv,
  type GuardedDrawn,
} from "./blocks";
import {
  el,
  preventDefault,
  type RenderChild,
  type RenderElement,
  type RenderEvents,
  type RenderNode,
  type RenderState,
  type RenderTree,
  type RenderView,
} from "./renderTypes";

export * from "./renderTypes";
export { renderBlockTree, type GuardedDrawn };

const editorEnv = (engine: BlockEngine): DrawEnv => ({
  engine,
  editing: engine.editable.value,
  blockClass: (id) => blockClass(engine, id),
  nest: (content) => nestedEngine(engine, content),
});

/** The engine of a nested document an editor draws is an editor engine, since the editor made it. */
export const treeEngine = (engine: BlockEngine, node: { engine?: ReaderEngine }): BlockEngine =>
  (node.engine as BlockEngine | undefined) ?? engine;

export const guardedDrawn = (engine: BlockEngine, blockId: BlockId): GuardedDrawn | null | undefined =>
  drawnGuarded(editorEnv(engine), blockId);

export const nestedEngine = (engine: BlockEngine, content: Parameters<typeof createBlockEngine>[0]): BlockEngine =>
  createBlockEngine(content, { ...engine.config, onUpdate: undefined, onCharDiff: undefined }, false);

let tipSeq = 0;

const tip = (engine: BlockEngine, text: string): RenderEvents => {
  let id = "";
  return {
    mouseenter: (e: Event) => {
      tipSeq += 1;
      id = `be-tip-${tipSeq}`;
      engine.config.onOpenOverlay?.({
        id,
        type: "tooltip",
        anchor: e.currentTarget as HTMLElement,
        placement: { side: "bottom" },
        props: { text },
      });
    },
    mouseleave: () => {
      if (id) engine.config.onCloseOverlay?.(id);
      id = "";
    },
  };
};

const viewOptions = (
  engine: BlockEngine,
  kind: string,
): Record<string, unknown> => {
  const c = engine.config;
  switch (kind) {
    case "file":
      return { onOpen: (id: string) => c.openAsset?.(id), requestMedia: c.requestMedia };
    case "pageBlock":
      return {
        onOpen: (id: string) => c.onOpenPageBlock?.(id),
        onRename: (id: string, label: string) => c.onRenamePageBlock?.(id, label),
        searchPages: c.searchPages,
        createPageBlock: c.createPageBlock,
      };
    case "article":
      return {
        onOpen: (id: string) => c.onOpenArticle?.(id),
        searchArticles: c.searchArticles,
        resolveArticle: c.resolveArticle,
      };
    case "bookmark":
    case "linkPreview":
      return { resolve: c.resolveLinkPreview };
    case "meetingNotes":
      return {
        socketUrl: c.audioSocketUrl,
        createSocket: c.createAudioSocket,
        onOpenRecording: c.onOpenRecording,
      };
    case "poll":
      return {
        create: c.createPoll,
        resolve: c.resolvePoll,
        vote: c.votePoll,
        update: c.updatePoll,
      };
    case "countdown":
      return { labels: c.countdownLabels };
    case "image":
    case "video":
    case "audio":
    case "pdf":
    case "imageGrid":
      return { requestMedia: c.requestMedia };
    default:
      return {};
  }
};

export const viewProps = (
  engine: BlockEngine,
  block: MarBlock,
): Record<string, unknown> => ({
  "data-block-id": block.id,
  class: [blockClass(engine, block.id), blockHook(block).class].filter(Boolean).join(" "),
  style: blockHook(block).style || undefined,
  node: {
    id: block.id,
    type: { name: block.kind },
    options: block.options,
    edit: block.edit,
    read: block.read,
    textContent: deltaText(contentOf(block)),
  },
  selected: isBlockSelected(engine, block.id),
  editable: engine.editable.value,
  engine,
  editor: { isEditable: engine.editable.value, authoring: engine.doc.value.type === "template" },
  extension: { options: viewOptions(engine, block.kind) },
  getPos: () => block.id,
  setText: (text: string) =>
    engine.dispatch((doc) => ({
      doc: updateBlock(doc, block.id, (b) => ({ ...b, content: [textOp(text)] })),
    })),
  updateAttributes: (patch: Record<string, unknown>) =>
    engine.dispatch((doc) => ({
      doc: updateBlock(doc, block.id, (b) => ({
        ...b,
        options: { ...b.options, ...patch },
      })),
    })),
  deleteNode: () =>
    engine.dispatch((doc) => ({ doc: removeBlock(doc, block.id) })),
});

const view = (engine: BlockEngine, block: MarBlock, extra: Record<string, unknown> = {}): RenderView => ({
  type: "view",
  key: block.id,
  kind: block.kind,
  block,
  props: { ...extra, ...viewProps(engine, block) },
});

const setOption = (engine: BlockEngine, id: BlockId, patch: (options: MarBlock["options"]) => MarBlock["options"]): void =>
  engine.dispatch((doc) => ({
    doc: updateBlock(doc, id, (b) => ({ ...b, options: patch(b.options) })),
  }));

const sourceInput = (
  engine: BlockEngine,
  block: MarBlock,
  placeholder: string,
  read: (block: MarBlock) => string,
  commit: (value: string) => void,
): RenderElement => {
  const text = read(block);
  const held = sourceTurn(engine, block.id, text);
  return el(
    "textarea",
    { class: "mar-be-source", spellcheck: "false", rows: String(Math.max(1, text.split("\n").length)), placeholder },
    [text],
    {
      input: (e: Event) => {
        const value = (e.target as HTMLTextAreaElement).value;
        held.text = value;
        commit(value);
        const stored = engine.doc.value.blocks[block.id];
        if (stored) held.text = read(stored);
      },
    },
    `source-${held.turn}`,
  );
};

const renderCode = (engine: BlockEngine, block: MarBlock): RenderElement => {
  if (!engine.editable.value) return renderCodeFallback(block);
  const language = String(block.options.language ?? "plaintext");
  return el(
    "div",
    { ...blockAttrs(block, `${blockClass(engine, block.id)} mar-be-code`), contenteditable: "false" },
    [
      el("span", { class: "mar-be-code-language" }, [language]),
      sourceInput(
        engine,
        block,
        "Code",
        (b) => deltaText(contentOf(b)),
        (value) =>
          engine.dispatch(
            (doc) => ({
              doc: updateBlock(doc, block.id, (b) => ({ ...b, content: [textOp(value)] })),
            }),
            { coalesce: true },
          ),
      ),
    ],
  );
};

const renderHtml = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const html = String(block.options.html ?? "");
  const attrs = { ...blockAttrs(block, `${blockClass(engine, block.id)} mar-be-html`), contenteditable: "false" };
  if (engine.editable.value && (block.options.source === true || !html)) {
    return el("div", attrs, [
      sourceInput(
        engine,
        block,
        "HTML",
        (b) => String(b.options.html ?? ""),
        (value) =>
          engine.dispatch(
            (doc) => ({
              doc: updateBlock(doc, block.id, (b) => ({ ...b, options: { ...b.options, html: value, source: true } })),
            }),
            { coalesce: true },
          ),
      ),
    ]);
  }
  return el("div", attrs, [el("iframe", { class: "mar-be-html-frame", srcdoc: html, sandbox: "", loading: "lazy" })]);
};

export const renderBlockNode = (
  engine: BlockEngine,
  block: MarBlock,
  state: RenderState,
): RenderNode => {
  const env = editorEnv(engine);
  const shape = contentShapeOf(block);
  const hasView = state.hasView(block.kind);

  if (shape === "none" || (shape === "delta" && !isTextKind(block.kind))) {
    if (!env.editing && READONLY_LINK_TYPES.has(block.kind)) {
      const mode = readonlyDisplayOf(block, engine.config.readonlyDisplay);
      if (mode !== "block") return renderReadonlyBlock(block, mode);
    }
    if (hasView) return view(engine, block, { contenteditable: "false" });
    if (block.kind === "codeBlock") return renderCode(engine, block);
    if (block.kind === "html") return renderHtml(engine, block);
    return renderLeafBlock(env, block, state);
  }

  if (shape === "delta") {
    if (hasView) return view(engine, block);
    return renderDeltaBlock(env, block, state, () =>
      setOption(engine, block.id, (o) => ({ ...o, collapsed: !o.collapsed })),
    );
  }

  const childTree: RenderTree = { type: "tree", key: "content", ids: childIds(block) };
  if (block.kind === "taskItem") {
    return renderTaskItem(env, block, childTree, (value) => setOption(engine, block.id, (o) => ({ ...o, checked: value })));
  }
  if ((block.kind === "tableHeader" || block.kind === "tableCell") && env.editing) {
    const loc = locate(engine.doc.value, block.id);
    const colIndex = loc?.index ?? 0;
    const rowId = loc?.parentId ?? null;
    const rowLoc = rowId ? locate(engine.doc.value, rowId) : null;
    const rowIndex = rowLoc?.index ?? 0;
    const tableId = rowLoc?.parentId ?? null;
    const attrs = blockAttrs(block, blockClass(engine, block.id));
    const cellChildren: RenderChild[] = [childTree];
    const ctlBtn = (key: string, sym: string, label: string, click: () => void): RenderElement =>
      el(
        "button",
        { type: "button", contenteditable: "false", class: "mar-table-edge-btn" },
        [sym],
        { ...tip(engine, label), mousedown: preventDefault, click },
        key,
      );
    if (tableId) {
      cellChildren.push(
        el("div", { contenteditable: "false", class: "mar-table-col-edge" }, [
          el("div", { class: "mar-table-edge-ctl" }, [
            ctlBtn("col-add", "+", "Insert column", () =>
              engine.dispatch((doc) => addColumn(doc, tableId, colIndex + 1))),
            ctlBtn("col-del", "−", "Delete column", () =>
              engine.dispatch((doc) => deleteColumn(doc, tableId, colIndex))),
          ]),
        ], undefined, "col-edge"),
      );
      if (colIndex === 0) {
        cellChildren.push(
          el("div", { contenteditable: "false", class: "mar-table-row-edge" }, [
            el("div", { class: "mar-table-edge-ctl" }, [
              ctlBtn("row-add", "+", "Insert row", () =>
                engine.dispatch((doc) => addRow(doc, tableId, rowIndex + 1))),
              ctlBtn("row-del", "−", "Delete row", () =>
                engine.dispatch((doc) => deleteRow(doc, tableId, rowIndex))),
            ]),
          ], undefined, "row-edge"),
        );
      }
    }
    return el(blockTag(block), { ...attrs, class: `${attrs.class} mar-table-cell` }, cellChildren);
  }
  if (block.kind === "table" && env.editing) {
    return el("div", { class: "mar-table-wrap" }, [
      el(blockTag(block), blockAttrs(block, blockClass(engine, block.id)), [childTree]),
    ]);
  }
  if (hasView) return view(engine, block);
  return (
    renderContainer(env, block, childTree, state) ??
    el(blockTag(block), blockAttrs(block, blockClass(engine, block.id)), [childTree])
  );
};
