import type { BlockId, Delta, MarBlock } from "../model/types";
import type { BlockEngine } from "../engine/BlockEngine";
import { contentShapeOf, isTextKind } from "../model/schema";
import { childIds, updateBlock, removeBlock, locate } from "../model/tree";
import { deltaText, textOp } from "../model/delta";
import { addColumn, addRow, deleteColumn, deleteRow } from "../ops/table";
import {
  blockTag,
  blockAttrs,
  blockClass,
  headingMeta,
  isBlockSelected,
  READONLY_LINK_TYPES,
  readonlyMeta,
} from "./nodeProps";

export type RenderAttrs = Record<string, string | number | boolean | undefined>;

export type RenderEvents = Partial<
  Record<"click" | "mousedown" | "mouseenter" | "mouseleave" | "change", (e: Event) => void>
>;

export interface RenderElement {
  type: "element";
  tag: string;
  key?: string | number;
  attrs?: RenderAttrs;
  on?: RenderEvents;
  children?: RenderChild[];
}

export interface RenderText {
  type: "text";
  key: string;
  block: MarBlock;
  headingNumber?: string;
}

export interface RenderTree {
  type: "tree";
  key?: string;
  ids: BlockId[];
}

export interface RenderBlock {
  type: "block";
  key: string;
  block: MarBlock;
}

export interface RenderView {
  type: "view";
  key: string;
  kind: string;
  block: MarBlock;
  props: Record<string, unknown>;
}

export interface RenderIcon {
  type: "icon";
  key?: string;
  icon: string;
  attrs: RenderAttrs;
}

export interface RenderCheckbox {
  type: "checkbox";
  key?: string;
  checked: boolean;
  disabled: boolean;
  attrs: RenderAttrs;
  update: (value: boolean) => void;
}

export type RenderNode =
  | RenderElement
  | RenderText
  | RenderTree
  | RenderBlock
  | RenderView
  | RenderIcon
  | RenderCheckbox;

export type RenderChild = RenderNode | string | null;

export interface RenderState {
  headingNumber?: string;
  active: number;
  setActive: (index: number) => void;
  hasView: (kind: string) => boolean;
}

const el = (
  tag: string,
  attrs: RenderAttrs = {},
  children: RenderChild[] = [],
  on?: RenderEvents,
  key?: string | number,
): RenderElement => ({ type: "element", tag, attrs, children, on, key });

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

const preventDefault = (e: Event): void => e.preventDefault();

const contentOf = (block: MarBlock): Delta =>
  Array.isArray(block.content) ? block.content : [];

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
  class: blockClass(engine, block.id),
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

const icon = (name: string, attrs: RenderAttrs = {}): RenderIcon => ({ type: "icon", icon: name, attrs });

const renderCodeFallback = (block: MarBlock): RenderElement =>
  el("pre", { "data-block-id": block.id }, [
    el("code", { class: `language-${String(block.options.language ?? "plaintext")}` }, [
      deltaText(contentOf(block)),
    ]),
  ]);

const followLink = (engine: BlockEngine) => (e: Event): void => {
  if (engine.editable.value) e.preventDefault();
};

const renderActions = (engine: BlockEngine, block: MarBlock): RenderElement =>
  el(
    "div",
    {
      ...blockAttrs(block, `${blockClass(engine, block.id)} mar-be-actions`),
      contenteditable: "false",
    },
    (Array.isArray(block.options.items) ? (block.options.items as Record<string, unknown>[]) : []).map(
      (item, i) =>
        el(
          "a",
          {
            class: `mar-be-action mar-be-action-${String(item.variant ?? "primary")}`,
            href: String(item.link ?? ""),
          },
          [String(item.text ?? "")],
          { click: followLink(engine) },
          i,
        ),
    ),
  );

const renderFeatureIcon = (source: string): RenderElement | null => {
  if (!source) return null;
  if (/\.svg(?:\?.*)?$/i.test(source)) {
    return el("span", {
      class: "mar-be-feature-icon mar-be-feature-icon-svg",
      style: `-webkit-mask-image:url('${source}');mask-image:url('${source}')`,
      contenteditable: "false",
    });
  }
  if (/^(?:(?:https?:)?\/\/|\.{0,2}\/)|\.(?:png|jpe?g|webp|gif|avif)(?:\?.*)?$/i.test(source)) {
    return el("img", { class: "mar-be-feature-icon", src: source, alt: "", contenteditable: "false" });
  }
  return el("span", { class: "mar-be-feature-icon mar-be-feature-icon-text", contenteditable: "false" }, [source]);
};

const renderFeature = (engine: BlockEngine, block: MarBlock, childTree: RenderTree): RenderElement => {
  const title = String(block.options.title ?? "");
  const link = String(block.options.link ?? "");
  return el("div", blockAttrs(block, `${blockClass(engine, block.id)} mar-be-feature`), [
    renderFeatureIcon(String(block.options.icon ?? "")),
    el("div", { class: "mar-be-feature-content" }, [
      title
        ? el("h3", { class: "mar-be-feature-title", contenteditable: "false" }, [
            link ? el("a", { href: link }, [title], { click: followLink(engine) }) : title,
          ])
        : null,
      el("div", { class: "mar-be-feature-body" }, [childTree]),
    ]),
  ]);
};

const renderComponent = (engine: BlockEngine, block: MarBlock, childTree: RenderTree): RenderElement =>
  el("div", blockAttrs(block, `${blockClass(engine, block.id)} mar-be-component`), [
    el("div", { class: "mar-be-component-label", contenteditable: "false" }, [
      el("span", { class: "mar-be-component-kind" }, ["Component"]),
      el("span", { class: "mar-be-component-name" }, [String(block.options.component ?? "")]),
    ]),
    el("div", { class: "mar-be-component-body" }, [childTree]),
  ]);

const renderTabs = (
  engine: BlockEngine,
  block: MarBlock,
  panels: { id: BlockId; label: string; attrs: RenderAttrs; body: RenderNode }[],
  state: RenderState,
  className: string,
): RenderElement => {
  const current = Math.min(state.active, Math.max(0, panels.length - 1));
  return el("div", blockAttrs(block, `${blockClass(engine, block.id)} ${className}`), [
    el(
      "div",
      { class: "mar-be-tabs-bar", role: "tablist", contenteditable: "false" },
      panels.map((panel, i) =>
        el(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": i === current ? "true" : "false",
            class: i === current ? "mar-be-tabs-tab mar-be-tabs-tab-active" : "mar-be-tabs-tab",
          },
          [panel.label],
          { mousedown: preventDefault, click: () => state.setActive(i) },
          panel.id,
        ),
      ),
    ),
    ...panels.map((panel, i) =>
      el("div", { role: "tabpanel", ...panel.attrs, hidden: i !== current }, [panel.body], undefined, `panel-${panel.id}`),
    ),
  ]);
};

const renderReadonlyBlock = (block: MarBlock): RenderElement => {
  const mode = String(block.options.readonlyDisplay ?? "link");
  if (mode === "hidden") {
    return el("span", { "data-block-id": block.id, style: "display:none" });
  }
  const { icon: name, label, href } = readonlyMeta(block);
  const plain = mode === "icon" || !href;
  const inner: RenderChild[] = [icon(name, { style: "font-size:1.1429em" }), el("span", {}, [label])];
  const linkEl = plain
    ? el("span", { class: "mar-be-readonly-link mar-be-readonly-plain" }, inner)
    : el("a", { class: "mar-be-readonly-link", href, target: "_blank", rel: "noopener" }, inner);
  return el("div", { "data-block-id": block.id, class: "mar-be-readonly", contenteditable: "false" }, [linkEl]);
};

const setOption = (engine: BlockEngine, id: BlockId, patch: (options: MarBlock["options"]) => MarBlock["options"]): void =>
  engine.dispatch((doc) => ({
    doc: updateBlock(doc, id, (b) => ({ ...b, options: patch(b.options) })),
  }));

export const blockChildren = (block: MarBlock): RenderNode =>
  isTextKind(block.kind)
    ? { type: "text", key: block.id, block }
    : { type: "tree", ids: childIds(block) };

export const renderBlockNode = (
  engine: BlockEngine,
  block: MarBlock,
  state: RenderState,
): RenderNode => {
  const shape = contentShapeOf(block);
  const hasView = state.hasView(block.kind);

  if (shape === "none" || (shape === "delta" && !isTextKind(block.kind))) {
    if (!engine.editable.value && READONLY_LINK_TYPES.has(block.kind)) {
      return renderReadonlyBlock(block);
    }
    if (hasView) return view(engine, block, { contenteditable: "false" });
    if (block.kind === "codeBlock") return renderCodeFallback(block);
    if (block.kind === "actions") return renderActions(engine, block);
    return el(blockTag(block), {
      ...blockAttrs(block, blockClass(engine, block.id)),
      contenteditable: "false",
    });
  }

  if (shape === "delta") {
    if (hasView) return view(engine, block);
    if (block.kind === "heading") {
      return el("div", { class: "mar-heading-wrap" }, [
        { type: "text", key: block.id, block, headingNumber: state.headingNumber },
        el(
          "button",
          {
            type: "button",
            contenteditable: "false",
            class: block.options.collapsed
              ? "mar-heading-toggle mar-heading-toggle-collapsed"
              : "mar-heading-toggle",
          },
          [icon("chevron-down", { size: "sm", style: "font-size:1.2em" })],
          {
            mousedown: preventDefault,
            click: () => setOption(engine, block.id, (o) => ({ ...o, collapsed: !o.collapsed })),
          },
          "toggle",
        ),
      ]);
    }
    return { type: "text", key: block.id, block };
  }

  const childTree: RenderTree = { type: "tree", key: "content", ids: childIds(block) };
  if (block.kind === "taskItem") {
    const checked = block.options.checked === true;
    return el(
      "li",
      {
        ...blockAttrs(block, blockClass(engine, block.id)),
        "data-checked": checked ? "true" : "false",
      },
      [
        {
          type: "checkbox",
          key: "check",
          checked,
          disabled: !engine.editable.value,
          attrs: { class: "mar-task-check", contenteditable: "false" },
          update: (value: boolean) => setOption(engine, block.id, (o) => ({ ...o, checked: value })),
        },
        el("div", { class: "mar-task-content" }, [childTree], undefined, "content"),
      ],
      undefined,
      block.id,
    );
  }
  if (
    (block.kind === "tableHeader" || block.kind === "tableCell") &&
    engine.editable.value
  ) {
    const loc = locate(engine.doc.value, block.id);
    const colIndex = loc?.index ?? 0;
    const rowId = loc?.parentId ?? null;
    const rowLoc = rowId ? locate(engine.doc.value, rowId) : null;
    const rowIndex = rowLoc?.index ?? 0;
    const tableId = rowLoc?.parentId ?? null;
    const attrs = blockAttrs(block, blockClass(engine, block.id));
    const cellChildren: RenderChild[] = [childTree];
    const ctlBtn = (
      key: string,
      sym: string,
      label: string,
      click: () => void,
    ): RenderElement =>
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
  if (block.kind === "table" && engine.editable.value) {
    return el("div", { class: "mar-table-wrap" }, [
      el(blockTag(block), blockAttrs(block, blockClass(engine, block.id)), [childTree]),
    ]);
  }
  if (hasView) return view(engine, block);
  if (block.kind === "feature") return renderFeature(engine, block, childTree);
  if (block.kind === "component") return renderComponent(engine, block, childTree);
  if (block.kind === "tabs" || block.kind === "codeGroup") {
    const children = childIds(block)
      .map((id) => engine.doc.value.blocks[id])
      .filter((child): child is MarBlock => child !== undefined);
    const panels =
      block.kind === "tabs"
        ? children.map((tab) => ({
            id: tab.id,
            label: String(tab.options.label ?? ""),
            attrs: blockAttrs(tab, `${blockClass(engine, tab.id)} mar-be-tabs-panel`) as RenderAttrs,
            body: { type: "tree", ids: childIds(tab) } as RenderNode,
          }))
        : children.map((code) => ({
            id: code.id,
            label: String(code.options.title || code.options.language || "text"),
            attrs: { class: "mar-be-tabs-panel" } as RenderAttrs,
            body: { type: "block", key: code.id, block: code } as RenderNode,
          }));
    return renderTabs(
      engine,
      block,
      panels,
      state,
      block.kind === "tabs" ? "mar-be-tabs" : "mar-be-tabs mar-be-tabs-code",
    );
  }
  return el(blockTag(block), blockAttrs(block, blockClass(engine, block.id)), [childTree]);
};

export const renderBlockTree = (
  engine: BlockEngine,
  ids: BlockId[],
): { block: MarBlock; headingNumber: string | undefined }[] => {
  const blocks = ids
    .map((id) => engine.doc.value.blocks[id])
    .filter((block): block is MarBlock => block !== undefined);
  const { hidden, numbers } = headingMeta(engine.numbering.value, blocks);
  return blocks
    .filter((block) => !hidden.has(block.id))
    .map((block) => ({ block, headingNumber: numbers.get(block.id) }));
};

export const iconFallback = (node: RenderIcon): RenderElement =>
  el("span", { class: "mar-be-icon", "data-icon": node.icon, "aria-hidden": "true", ...node.attrs });

export const checkboxFallback = (node: RenderCheckbox): RenderElement =>
  el(
    "input",
    { ...node.attrs, type: "checkbox", disabled: node.disabled, checked: node.checked },
    [],
    { change: (e: Event) => node.update((e.target as HTMLInputElement).checked) },
  );

export const styleObject = (style: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const rule of style.split(";")) {
    const at = rule.indexOf(":");
    if (at < 0) continue;
    const name = rule.slice(0, at).trim();
    const value = rule.slice(at + 1).trim();
    if (!name || !value) continue;
    out[name.startsWith("--") ? name : name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
  }
  return out;
};
