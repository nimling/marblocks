import type { BlockId, Delta, MarBlock } from "../model/types";
import { createBlockEngine, type BlockEngine } from "../engine/BlockEngine";
import type { EditorConfig, PollData } from "../engine/config";
import { countdownDrawn, hostData, putHostData, sourceTurn } from "../engine/hostData";
import type { MarArticleBlockRef, MarBlockGuard } from "../types/marBlockEditor.types";
import { ARTICLE_TEASER_LIMIT, contentShapeOf, isTextKind } from "../model/schema";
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
  readonlyDisplayOf,
  readonlyMeta,
} from "./nodeProps";

export type RenderAttrs = Record<string, string | number | boolean | undefined>;

export type RenderEvents = Partial<
  Record<"click" | "mousedown" | "mouseenter" | "mouseleave" | "change" | "input", (e: Event) => void>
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
  engine?: BlockEngine;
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

const renderReadonlyBlock = (block: MarBlock, mode: string): RenderElement => {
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

const option = (block: MarBlock, name: string): string => String(block.options[name] ?? "");

const rem = (px: number): string => `${px / 16}rem`;

const leafAttrs = (engine: BlockEngine, block: MarBlock, className: string): RenderAttrs => ({
  ...blockAttrs(block, `${blockClass(engine, block.id)} ${className}`),
  contenteditable: "false",
});

const renderEmpty = (variant: string, art: RenderChild[], title: string, hint: string): RenderElement =>
  el("div", { class: `mar-be-empty mar-be-empty-${variant}` }, [
    ...art,
    el("span", { class: "mar-be-empty-text" }, [
      el("span", { class: "mar-be-empty-title" }, [title]),
      el("span", { class: "mar-be-empty-hint" }, [hint]),
    ]),
  ]);

const EMPTY_HINT = "Set the source from the block menu";

const renderEmptyMedia = (kind: string): RenderElement => {
  switch (kind) {
    case "image":
      return renderEmpty(
        "image",
        [
          el("span", { class: "mar-be-empty-art" }, [
            el("span", { class: "mar-be-empty-sun" }),
            el("span", { class: "mar-be-empty-peak mar-be-empty-peak-far" }),
            el("span", { class: "mar-be-empty-peak mar-be-empty-peak-near" }),
          ]),
        ],
        "No image yet",
        EMPTY_HINT,
      );
    case "video":
      return renderEmpty(
        "video",
        [
          el("span", { class: "mar-be-empty-art" }, [
            el("span", { class: "mar-be-empty-play" }, [icon("play")]),
            el("span", { class: "mar-be-empty-scrub" }),
          ]),
        ],
        "No video yet",
        EMPTY_HINT,
      );
    case "pdf":
      return renderEmpty(
        "page",
        [
          el("span", { class: "mar-be-empty-art" }, [
            el(
              "span",
              { class: "mar-be-empty-sheet" },
              [0, 1, 2, 3, 4].map((i) => el("span", { class: "mar-be-empty-line" }, [], undefined, i)),
            ),
          ]),
        ],
        "No PDF yet",
        EMPTY_HINT,
      );
    case "audio":
      return renderEmpty(
        "row",
        [el("span", { class: "mar-be-empty-thumb" }, [icon("music")])],
        "No audio yet",
        EMPTY_HINT,
      );
    case "file":
      return renderEmpty(
        "row",
        [el("span", { class: "mar-be-empty-thumb" }, [icon("file")])],
        "No file yet",
        EMPTY_HINT,
      );
    default:
      return renderEmpty(
        "browser",
        [
          el("span", { class: "mar-be-empty-art" }, [
            el("span", { class: "mar-be-empty-chrome" }, [
              el("span", { class: "mar-be-empty-dot" }),
              el("span", { class: "mar-be-empty-dot" }),
              el("span", { class: "mar-be-empty-dot" }),
              el("span", { class: "mar-be-empty-url" }),
            ]),
            el("span", { class: "mar-be-empty-viewport" }, [icon(kind === "embed" ? "code" : "globe")]),
          ]),
        ],
        kind === "embed" ? "No embed yet" : "No link yet",
        EMPTY_HINT,
      );
  }
};

const renderCallout = (engine: BlockEngine, block: MarBlock, childTree: RenderTree): RenderElement => {
  const variant = String(block.options.variant ?? "info");
  const fallback = variant.charAt(0).toUpperCase() + variant.slice(1);
  const title = block.options.title == null ? fallback : String(block.options.title);
  const inline = option(block, "inline");
  const collapsible = block.options.collapsible === true;
  const attrs = blockAttrs(
    block,
    [
      blockClass(engine, block.id),
      "mar-callout",
      `mar-callout-${variant}`,
      collapsible ? "mar-callout-collapsible" : "",
      inline ? `mar-callout-inline mar-callout-inline-${inline}` : "",
    ]
      .filter(Boolean)
      .join(" "),
  );
  if (collapsible) {
    return el("details", { ...attrs, open: block.options.open === true }, [
      el("summary", { class: "mar-callout-title", contenteditable: "false" }, [title || fallback]),
      el("div", { class: "mar-callout-content" }, [childTree]),
    ]);
  }
  return el("div", attrs, [
    el("div", { class: "mar-callout-icon", contenteditable: "false" }, [
      icon(String(block.options.icon ?? "info")),
    ]),
    el("div", { class: "mar-callout-content" }, [
      title ? el("div", { class: "mar-callout-title", contenteditable: "false" }, [title]) : null,
      el("div", {}, [childTree]),
    ]),
  ]);
};

const renderToggle = (
  engine: BlockEngine,
  block: MarBlock,
  childTree: RenderTree,
  state: RenderState,
): RenderElement => {
  const flipped = state.active === 1;
  const open = (block.options.open !== false) !== flipped;
  return el(
    "div",
    blockAttrs(
      block,
      [
        blockClass(engine, block.id),
        "mar-be-toggle",
        open ? "mar-be-toggle-open" : "",
        block.options.background !== false ? "mar-be-toggle-bg" : "",
      ]
        .filter(Boolean)
        .join(" "),
    ),
    [
      el("div", { class: "mar-be-toggle-head", contenteditable: "false" }, [
        el(
          "button",
          { type: "button", class: "mar-be-toggle-chevron", "aria-expanded": open ? "true" : "false" },
          [icon("chevron-down", { size: "sm" })],
          { mousedown: preventDefault, click: () => state.setActive(flipped ? 0 : 1) },
        ),
        el("span", { class: "mar-be-toggle-summary-text" }, [option(block, "summary")]),
      ]),
      el("div", { class: "mar-be-toggle-body", hidden: !open }, [
        el("div", { class: "mar-be-toggle-inner" }, [el("div", {}, [childTree])]),
      ]),
    ],
  );
};

const renderSection = (engine: BlockEngine, block: MarBlock, childTree: RenderTree): RenderElement => {
  const locked = block.edit === "lockBlock" || block.edit === "locked";
  return el(
    "div",
    blockAttrs(
      block,
      `${blockClass(engine, block.id)} mar-be-section${locked ? " mar-be-section-locked" : ""}`,
    ),
    [
      el("div", { class: "mar-be-section-head", contenteditable: "false" }, [
        el("span", { class: "mar-be-section-heading" }, [option(block, "heading")]),
      ]),
      el("div", { class: "mar-be-section-body" }, [childTree]),
    ],
  );
};

const renderTemplate = (engine: BlockEngine, block: MarBlock, childTree: RenderTree | null): RenderElement => {
  const reference = el("span", { class: "mar-be-template-ref", contenteditable: "false" }, [
    el("span", { class: "mar-be-template-open" }, [childTree ? "{range ." : "{."]),
    el("span", { class: "mar-be-template-field-text" }, [option(block, "field")]),
    el("span", { class: "mar-be-template-close" }, ["}"]),
  ]);
  if (!childTree) return el("div", leafAttrs(engine, block, "mar-be-template mar-be-template-leaf"), [reference]);
  return el(
    "div",
    blockAttrs(block, `${blockClass(engine, block.id)} mar-be-template mar-be-template-repeat`),
    [reference, el("div", { class: "mar-be-template-body" }, [childTree])],
  );
};

const renderBreak = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const mode = String(block.options.mode ?? "always");
  const effective = mode === "auto" ? engine.doc.value.page.break.mode : mode;
  return el(
    "div",
    {
      ...leafAttrs(engine, block, `mar-be-break mar-be-break-${effective}`),
      style: `break-after:${effective === "always" ? "page" : effective}`,
    },
    [el("span", { class: "mar-be-break-rule" }), el("span", { class: "mar-be-break-rule" })],
  );
};

const renderImage = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const o = block.options;
  const src = option(block, "src");
  const height = Number(o.height) || 0;
  const cropX = Number(o.cropX ?? 0);
  const cropY = Number(o.cropY ?? 0);
  const cropScale = Number(o.cropScale ?? 1);
  const cropped = cropX !== 0 || cropY !== 0 || cropScale !== 1;
  const frame = [
    "mar-be-image-frame",
    o.fit === false ? "mar-be-image-frame-auto" : "",
    cropped || height ? "mar-be-image-frame-cropped" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return el(
    "div",
    leafAttrs(engine, block, `mar-be-image mar-be-image-${String(o.align ?? "center")}`),
    [
      src
        ? el("div", { class: frame, style: height ? `height:${rem(height)}` : undefined }, [
            el("img", {
              src,
              style: `object-fit:${String(o.objectFit ?? "cover")};transform:translate(${rem(cropX)}, ${rem(cropY)}) scale(${cropScale})`,
              draggable: "false",
              alt: option(block, "alt"),
              title: o.title ? String(o.title) : undefined,
            }),
          ])
        : engine.editable.value
          ? renderEmptyMedia("image")
          : null,
    ],
  );
};

const renderImageGrid = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const o = block.options;
  const columns = Math.min(6, Math.max(1, Number(o.columns) || 3));
  const rows = Math.min(6, Math.max(1, Number(o.rows) || 2));
  const gap = Math.max(0, Number(o.gap) || 0);
  const radius = Math.max(0, Number(o.radius) || 0);
  const showTitle = o.showTitle !== false;
  const images = Array.isArray(o.images) ? (o.images as string[]) : [];
  return el(
    "div",
    showTitle ? { class: "mar-be-image-grid" } : leafAttrs(engine, block, "mar-be-image-grid"),
    [
      showTitle
        ? el(
            "div",
            { class: `mar-be-image-grid-title mar-be-image-grid-title-${String(o.titleSize ?? "md")}` },
            [{ type: "text", key: block.id, block }],
            undefined,
            "title",
          )
        : null,
      el(
        "div",
        {
          class: "mar-be-image-grid-grid",
          contenteditable: "false",
          style: `grid-template-columns:repeat(${columns}, 1fr);gap:${rem(gap)}`,
        },
        Array.from({ length: columns * rows }, (_, i) => {
          const image = images[i] ?? "";
          return el(
            "div",
            {
              class: image ? "mar-be-image-grid-cell" : "mar-be-image-grid-cell mar-be-image-grid-cell-empty",
              style: `border-radius:${rem(radius)}`,
            },
            image ? [el("img", { src: image, alt: "" })] : [],
            undefined,
            i,
          );
        }),
        undefined,
        "grid",
      ),
    ],
  );
};

const COUNTDOWN_LABELS = { days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds" };

const renderCountdown = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const labels = engine.config.countdownLabels ?? COUNTDOWN_LABELS;
  const background = String(block.options.background ?? "none");
  const step = Number(background.split("-")[1]);
  const image = option(block, "backgroundImage");
  const date = new Date(option(block, "target"));
  const total = Number.isNaN(date.getTime()) ? 0 : Math.max(0, Math.floor((date.getTime() - Date.now()) / 1000));
  if (total > 0) countdownDrawn(engine);
  const units: [string, number][] = [
    [labels.days, Math.floor(total / 86400)],
    [labels.hours, Math.floor(total / 3600) % 24],
    [labels.minutes, Math.floor(total / 60) % 60],
    [labels.seconds, total % 60],
  ];
  const style = [
    background === "none" ? "" : `background-color:var(--mar-${background})`,
    image ? `background-image:url('${image}')` : "",
  ]
    .filter(Boolean)
    .join(";");
  return el(
    "div",
    {
      class: [
        "mar-be-countdown",
        `mar-be-countdown-${String(block.options.mode ?? "stacked")}`,
        image ? "mar-be-countdown-image" : "",
        Number.isFinite(step) && step >= 500 ? "mar-be-countdown-dark" : "",
      ]
        .filter(Boolean)
        .join(" "),
      style: style || undefined,
    },
    [
      el("div", { class: "mar-be-countdown-title" }, [{ type: "text", key: block.id, block }], undefined, "title"),
      el(
        "div",
        { class: "mar-be-countdown-units", contenteditable: "false" },
        units.map(([label, value], i) =>
          el(
            "div",
            { class: "mar-be-countdown-unit" },
            [
              el("span", { class: "mar-be-countdown-value" }, [String(value).padStart(2, "0")]),
              el("span", { class: "mar-be-countdown-label" }, [label]),
            ],
            undefined,
            i,
          ),
        ),
        undefined,
        "units",
      ),
    ],
  );
};

const renderTableOfContents = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const doc = engine.doc.value;
  const found: { id: BlockId; level: number; text: string }[] = [];
  const collect = (ids: BlockId[]): void => {
    for (const id of ids) {
      const child = doc.blocks[id];
      if (!child) continue;
      if (child.kind === "heading") {
        found.push({
          id: child.id,
          level: Number(child.options.level) || 1,
          text: deltaText(contentOf(child)) || "Untitled",
        });
      }
      collect(childIds(child));
    }
  };
  collect(doc.root);
  const start = found.length ? Math.min(...found.map((f) => f.level)) : 1;
  const counters = [0, 0, 0, 0, 0, 0, 0];
  const items = found.map((entry) => {
    counters[entry.level] = (counters[entry.level] ?? 0) + 1;
    for (let l = entry.level + 1; l <= 6; l += 1) counters[l] = 0;
    const parts: number[] = [];
    for (let l = start; l <= entry.level; l += 1) parts.push(counters[l] ?? 0);
    return el(
      "button",
      {
        type: "button",
        class: "mar-toc-item",
        title: entry.text,
        style: `--mar-toc-depth:${entry.level - start}`,
      },
      [
        el("span", { class: "mar-toc-mark" }),
        el("span", { class: "mar-toc-number" }, [parts.join(".")]),
        el("span", { class: "mar-toc-text" }, [entry.text]),
      ],
      {
        mousedown: preventDefault,
        click: (e: Event) =>
          (e.currentTarget as HTMLElement).ownerDocument
            .querySelector(`[data-block-id="${entry.id}"]`)
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      },
      entry.id,
    );
  });
  return el("div", leafAttrs(engine, block, "mar-toc-anchor"), [
    el("div", { class: "mar-toc-flow" }, [
      el(
        "nav",
        {
          class: [
            "mar-toc",
            block.options.bare ? "mar-toc-bare" : "",
            block.options.autoWidth ? "mar-toc-auto" : "",
          ]
            .filter(Boolean)
            .join(" "),
          style: `--mar-toc-scale:${Number(block.options.fontScale) || 1}`,
        },
        [
          block.options.showTitle !== false
            ? el("div", { class: "mar-toc-title" }, ["Table of contents"], undefined, "title")
            : null,
          items.length ? null : el("div", { class: "mar-toc-empty" }, ["No headings yet"], undefined, "empty"),
          ...items,
        ],
      ),
    ]),
  ]);
};

const renderPoll = (engine: BlockEngine, block: MarBlock, state: RenderState): RenderElement => {
  const pollId = option(block, "pollId");
  const { resolvePoll, votePoll } = engine.config;
  const input = `poll:${pollId}`;
  const data = pollId
    ? hostData<PollData>(engine, block.id, input, resolvePoll && (() => resolvePoll(pollId)))
    : undefined;
  const options = data?.options ?? (Array.isArray(block.options.options) ? (block.options.options as string[]) : []);
  const votes = data?.votes ?? [];
  const total = votes.reduce((sum, count) => sum + count, 0);
  const picked = data?.userVoteIndex ?? state.active - 1;
  const closed = data?.status === "closed";
  const results = !!data && (picked >= 0 || closed);
  const locked = engine.editable.value || !votePoll || !pollId || picked >= 0 || closed;
  const percent = (index: number): number => (total ? Math.round(((votes[index] ?? 0) / total) * 100) : 0);
  return el("div", leafAttrs(engine, block, "mar-be-poll"), [
    el("div", { class: "mar-be-poll-question" }, [data?.question ?? option(block, "question")]),
    el(
      "div",
      { class: "mar-be-poll-options" },
      options.map((label, i) =>
        el(
          "button",
          {
            type: "button",
            class: picked === i ? "mar-be-poll-option mar-be-poll-option-picked" : "mar-be-poll-option",
            disabled: locked,
          },
          [
            results
              ? el("span", { class: "mar-be-poll-option-fill", style: `width:${percent(i)}%` }, [], undefined, "fill")
              : null,
            el("span", { class: "mar-be-poll-option-label" }, [String(label)], undefined, "label"),
            results
              ? el("span", { class: "mar-be-poll-option-pct" }, [`${percent(i)}%`], undefined, "pct")
              : null,
          ],
          locked || !votePoll
            ? undefined
            : {
                click: () => {
                  state.setActive(i + 1);
                  void votePoll(pollId, i).then(
                    (next) => putHostData(engine, block.id, input, next),
                    () => {},
                  );
                },
              },
          i,
        ),
      ),
      undefined,
      "options",
    ),
    results ? el("div", { class: "mar-be-poll-total" }, [`${total} votes`], undefined, "total") : null,
  ]);
};

const renderInput = (
  engine: BlockEngine,
  block: MarBlock,
  field: RenderElement,
  frozen = engine.editable.value,
): RenderElement =>
  el("div", leafAttrs(engine, block, "mar-be-input"), [
    el("div", { class: "mar-be-input-head" }, [
      el("span", { class: "mar-be-input-label" }, [
        option(block, "label"),
        block.options.required === true ? el("span", { class: "mar-be-input-required" }, ["*"]) : null,
      ]),
    ]),
    el("div", { class: frozen ? "mar-be-input-freeze" : "mar-be-input-field" }, [field]),
  ]);

const renderTextInput = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const attrs: RenderAttrs = {
    class: "mar-be-input-control",
    name: option(block, "key") || undefined,
    required: block.options.required === true,
    disabled: engine.editable.value || block.options.interactive === false,
  };
  return renderInput(
    engine,
    block,
    block.options.multiline === true
      ? el("textarea", { ...attrs, rows: 3 })
      : el("input", { ...attrs, type: "text" }),
  );
};

const renderChoiceInput = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const choices = Array.isArray(block.options.options) ? (block.options.options as string[]) : [];
  const target = option(block, "target");
  const disabled = engine.editable.value || block.options.interactive === false;
  const name = option(block, "key") || block.id;
  if (target) {
    return renderInput(
      engine,
      block,
      el("select", { class: "mar-be-input-control", name, disabled: true }, [
        el("option", {}, [target.charAt(0).toUpperCase() + target.slice(1)]),
      ]),
    );
  }
  return renderInput(
    engine,
    block,
    el(
      "div",
      { class: "mar-be-input-choices", role: block.options.multi === true ? "group" : "radiogroup" },
      choices.map((choice, i) =>
        el(
          "label",
          { class: "mar-be-input-choice" },
          [
            el("input", {
              type: block.options.multi === true ? "checkbox" : "radio",
              name,
              value: String(choice),
              disabled,
            }),
            el("span", {}, [String(choice)]),
          ],
          undefined,
          i,
        ),
      ),
    ),
  );
};

const renderRatingInput = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const max = Math.min(10, Math.max(2, Number(block.options.max) || 5));
  return renderInput(
    engine,
    block,
    el(
      "div",
      {
        class: "mar-slider mar-slider-horizontal",
        role: "slider",
        "aria-valuemin": 1,
        "aria-valuemax": max,
        "aria-valuenow": 1,
        "aria-disabled": "false",
      },
      [
        el("span", { class: "mar-slider-value" }, ["1"]),
        el("div", { class: "mar-slider-track" }, [
          el("div", { class: "mar-slider-rail" }),
          el("div", { class: "mar-slider-fill", style: "width:0%" }),
          ...Array.from({ length: max }, (_, i) =>
            el("div", { class: "mar-slider-tick", style: `left:${(i / (max - 1)) * 100}%` }, [], undefined, i),
          ),
          el("div", { class: "mar-slider-handle", style: "left:0%" }, [], undefined, "handle"),
        ]),
      ],
    ),
    true,
  );
};

const renderMeetingNotes = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const transcript = option(block, "transcript");
  const recId = option(block, "recId");
  const recording = recId ? engine.config.resolveRecordingUrl?.(recId) ?? "" : "";
  return el("div", leafAttrs(engine, block, "mar-be-rec-readonly"), [
    el("div", { class: "mar-be-rec-readonly-title" }, ["Transcript"]),
    recording ? el("audio", { src: recording, controls: true, preload: "none" }) : null,
    transcript ? el("div", { class: "mar-be-rec-readonly-text" }, [transcript]) : null,
  ]);
};

const renderVideo = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const src = option(block, "src");
  const height = Number(block.options.height) || 0;
  return el("div", leafAttrs(engine, block, "mar-be-video"), [
    src
      ? el("video", {
          src,
          controls: true,
          preload: "metadata",
          class: block.options.fit === false ? "mar-be-video-auto" : undefined,
          style: height ? `height:${rem(height)}` : undefined,
        })
      : renderEmptyMedia("video"),
  ]);
};

const renderAudio = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const src = option(block, "src");
  const title = option(block, "title") || option(block, "name");
  const description = option(block, "description");
  const cover = option(block, "cover");
  if (!src) return el("div", leafAttrs(engine, block, "mar-be-audio"), [renderEmptyMedia("audio")]);
  return el("div", leafAttrs(engine, block, "mar-be-audio"), [
    cover ? el("img", { class: "mar-be-audio-cover", src: cover, alt: "" }) : null,
    el("div", { class: "mar-be-audio-body" }, [
      title ? el("div", { class: "mar-be-audio-title" }, [title]) : null,
      description ? el("div", { class: "mar-be-audio-description" }, [description]) : null,
      el("audio", { src, controls: true, preload: "metadata" }),
    ]),
  ]);
};

const renderFrame = (
  engine: BlockEngine,
  block: MarBlock,
  src: string,
  title: string,
  caption: RenderChild = null,
  fixed = false,
): RenderElement => {
  const height = Number(block.options.height) || 384;
  return el("div", leafAttrs(engine, block, "mar-be-frame"), [
    src
      ? el("iframe", {
          src,
          title,
          loading: "lazy",
          class: fixed ? "mar-be-frame-static" : undefined,
          style: `height:${rem(height)}`,
        })
      : renderEmptyMedia(block.kind),
    caption,
  ]);
};

const renderMap = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const lat = Number(block.options.lat ?? 0);
  const lng = Number(block.options.lng ?? 0);
  const zoom = Math.min(19, Math.max(1, Number(block.options.zoom) || 13));
  const label = option(block, "label");
  const address = option(block, "address");
  const span = 360 / 2 ** zoom;
  const dLng = span * 1.5;
  const dLat = span * 0.75 * Math.cos((lat * Math.PI) / 180);
  const bbox = [lng - dLng, lat - dLat, lng + dLng, lat + dLat].join("%2C");
  const caption =
    block.options.variant === "card"
      ? el("div", { class: "mar-be-frame-caption" }, [
          el("div", { class: "mar-be-card-body" }, [
            label ? el("div", { class: "mar-be-card-title" }, [label]) : null,
            address ? el("div", { class: "mar-be-card-description" }, [address]) : null,
          ]),
          el(
            "a",
            {
              class: "mar-be-readonly-link",
              href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`,
              target: "_blank",
              rel: "noopener",
            },
            [icon("open-in-new"), el("span", {}, ["Open in maps"])],
          ),
        ])
      : null;
  return renderFrame(
    engine,
    block,
    `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`,
    label || address || "Map",
    caption,
    block.options.interactive !== true,
  );
};

const renderCard = (
  engine: BlockEngine,
  block: MarBlock,
  parts: { thumb?: string; image?: string; title: string; description?: string; meta?: string; inline?: boolean },
  on?: RenderEvents,
): RenderElement =>
  el(
    "div",
    leafAttrs(engine, block, parts.inline ? "mar-be-card mar-be-card-inline" : "mar-be-card"),
    [
      parts.image
        ? el("img", { class: "mar-be-card-image", src: parts.image, alt: "" })
        : parts.thumb
          ? el("span", { class: "mar-be-card-thumb" }, [icon(parts.thumb)])
          : null,
      el("div", { class: "mar-be-card-body" }, [
        el("div", { class: "mar-be-card-title" }, [parts.title]),
        parts.description ? el("div", { class: "mar-be-card-description" }, [parts.description]) : null,
        parts.meta ? el("div", { class: "mar-be-card-meta" }, [parts.meta]) : null,
      ]),
    ],
    on,
  );

const renderLink = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const url = option(block, "url");
  if (!url) return el("div", leafAttrs(engine, block, "mar-be-card"), [renderEmptyMedia(block.kind)]);
  const host = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i.exec(url)?.[1] ?? url;
  const resolve = engine.config.resolveLinkPreview;
  const preview = hostData<Record<string, unknown>>(engine, block.id, `link:${url}`, resolve && (() => resolve(url)));
  const text = (name: string): string => (typeof preview?.[name] === "string" ? (preview[name] as string) : "");
  return renderCard(engine, block, {
    thumb: "globe",
    image: text("imageUrl") || undefined,
    title: text("title") || host,
    description: text("description") || url,
    meta: preview ? host : undefined,
    inline: block.options.display !== "card",
  });
};

const renderFile = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const assetId = option(block, "assetId");
  if (!assetId && !option(block, "url")) {
    return el("div", leafAttrs(engine, block, "mar-be-card"), [renderEmptyMedia("file")]);
  }
  const open = engine.config.openAsset;
  return renderCard(
    engine,
    block,
    { thumb: "file", title: option(block, "name") || "File", meta: option(block, "mimeType"), inline: true },
    assetId && open ? { click: () => open(assetId) } : undefined,
  );
};

const renderPageBlock = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const assetId = option(block, "assetId");
  const open = engine.config.onOpenPageBlock;
  return renderCard(
    engine,
    block,
    { thumb: option(block, "icon") || "file", title: option(block, "label") || "Page", inline: true },
    assetId && open ? { click: () => open(assetId) } : undefined,
  );
};

type WeatherReading = Awaited<ReturnType<NonNullable<EditorConfig["resolveWeather"]>>>;

const renderWeather = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const lat = Number(block.options.lat ?? 0);
  const lng = Number(block.options.lng ?? 0);
  const resolve = engine.config.resolveWeather;
  const reading = hostData<WeatherReading>(
    engine,
    block.id,
    `weather:${lat},${lng}`,
    resolve && (() => resolve({ lat, lng })),
  );
  return renderCard(engine, block, {
    thumb: reading?.icon || "cloud-sun",
    title: option(block, "label") || option(block, "address") || "Weather",
    description: reading
      ? [`${reading.temperature}${reading.unit ?? "°"}`, reading.summary].filter(Boolean).join(" · ")
      : `${lat}, ${lng}`,
    inline: block.options.variant === "inline",
  });
};

const renderArticle = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const o = block.options;
  const articleId = option(block, "articleId");
  const resolve = engine.config.resolveArticle;
  const entry = articleId
    ? hostData<MarArticleBlockRef>(engine, block.id, `article:${articleId}`, resolve && (() => resolve(articleId)))
    : undefined;
  const title = entry?.title ?? option(block, "title");
  if (!articleId && !title) {
    return el("div", leafAttrs(engine, block, "mar-be-card"), [
      renderEmpty(
        "row",
        [el("span", { class: "mar-be-empty-thumb" }, [icon("newspaper")])],
        "No article yet",
        "Pick an article from the block menu",
      ),
    ]);
  }
  const url = entry?.url ?? option(block, "url");
  const links = String(o.links ?? "all");
  const description = entry?.description ?? option(block, "description");
  const limit = ARTICLE_TEASER_LIMIT[String(o.teaser ?? "long")];
  const teaser = limit !== undefined && description.length > limit ? `${description.slice(0, limit)}…` : description;
  const written = entry?.date ?? option(block, "date");
  const date = new Date(written);
  const meta = [
    Number.isNaN(date.getTime()) ? written : date.toLocaleDateString(),
    entry?.author ?? option(block, "author"),
    ...(entry?.tags ?? (Array.isArray(o.tags) ? (o.tags as string[]) : [])),
  ]
    .filter(Boolean)
    .join(" · ");
  const image = o.arrange === "none" || o.design === "text" ? "" : entry?.imageUrl ?? option(block, "imageUrl");
  const open = engine.config.onOpenArticle;
  return el(
    "div",
    leafAttrs(engine, block, "mar-be-card mar-be-article"),
    [
      image ? el("img", { class: "mar-be-card-image", src: image, alt: "" }) : null,
      el("div", { class: "mar-be-card-body" }, [
        el("div", { class: "mar-be-card-title" }, [
          url && (links === "all" || links === "title")
            ? el("a", { href: url }, [title], { click: followLink(engine) })
            : title,
        ]),
        teaser ? el("div", { class: "mar-be-card-description" }, [teaser]) : null,
        meta ? el("div", { class: "mar-be-card-meta" }, [meta]) : null,
        url && (links === "all" || links === "more")
          ? el("a", { class: "mar-be-readonly-link", href: url }, ["Read more"], { click: followLink(engine) })
          : null,
      ]),
    ],
    articleId && open && !engine.editable.value ? { click: () => open(articleId) } : undefined,
  );
};

export const guardMark = (guard: MarBlockGuard): RenderElement =>
  el(
    "span",
    {
      class: "mar-be-guard",
      contenteditable: "false",
      role: "img",
      tabindex: 0,
      title: guard.label,
      "aria-label": guard.label,
      "data-guard": guard.id,
    },
    [],
    undefined,
    "guard",
  );

export interface GuardedDrawn {
  guard: MarBlockGuard;
  engine: BlockEngine;
}

export const guardedDrawn = (engine: BlockEngine, blockId: BlockId): GuardedDrawn | null | undefined => {
  const load = engine.config.loadGuarded;
  return hostData<GuardedDrawn | null>(
    engine,
    blockId,
    "guarded",
    load &&
      (() =>
        load(blockId).then((found) => (found ? { guard: found.guard, engine: nestedEngine(engine, found.content) } : null))),
  );
};

export const nestedEngine = (engine: BlockEngine, content: GuardedContent): BlockEngine =>
  createBlockEngine(content, { ...engine.config, onUpdate: undefined, onCharDiff: undefined }, false);

type GuardedContent = Parameters<typeof createBlockEngine>[0];

const renderGuarded = (engine: BlockEngine, block: MarBlock): RenderElement => {
  const drawn = guardedDrawn(engine, block.id);
  const attrs = { ...blockAttrs(block, `${blockClass(engine, block.id)} mar-be-guarded`), contenteditable: "false" };
  if (!drawn) return el("div", { ...attrs, hidden: true });
  return el("div", attrs, [
    el("div", { class: "mar-be-guarded-body", "data-nested-doc": "" }, [
      { type: "tree", key: "nested", ids: drawn.engine.doc.value.root, engine: drawn.engine },
    ]),
    guardMark(drawn.guard),
  ]);
};

const renderLeaf = (engine: BlockEngine, block: MarBlock, state: RenderState): RenderElement | null => {
  switch (block.kind) {
    case "break":
      return renderBreak(engine, block);
    case "image":
      return renderImage(engine, block);
    case "video":
      return renderVideo(engine, block);
    case "audio":
      return renderAudio(engine, block);
    case "pdf":
      return renderFrame(engine, block, option(block, "src"), option(block, "name") || "PDF");
    case "embed":
      return renderFrame(engine, block, option(block, "url"), "Embed");
    case "map":
      return renderMap(engine, block);
    case "file":
      return renderFile(engine, block);
    case "bookmark":
    case "linkPreview":
      return renderLink(engine, block);
    case "pageBlock":
      return renderPageBlock(engine, block);
    case "article":
      return renderArticle(engine, block);
    case "weather":
      return renderWeather(engine, block);
    case "tableOfContents":
      return renderTableOfContents(engine, block);
    case "template":
      return renderTemplate(engine, block, null);
    case "poll":
      return renderPoll(engine, block, state);
    case "textInput":
      return renderTextInput(engine, block);
    case "choiceInput":
      return renderChoiceInput(engine, block);
    case "ratingInput":
      return renderRatingInput(engine, block);
    case "meetingNotes":
      return renderMeetingNotes(engine, block);
    case "guarded":
      return renderGuarded(engine, block);
    default:
      return null;
  }
};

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
      const mode = readonlyDisplayOf(block, engine.config.readonlyDisplay);
      if (mode !== "block") return renderReadonlyBlock(block, mode);
    }
    if (hasView) return view(engine, block, { contenteditable: "false" });
    if (block.kind === "codeBlock") return renderCode(engine, block);
    if (block.kind === "html") return renderHtml(engine, block);
    if (block.kind === "actions") return renderActions(engine, block);
    const leaf = renderLeaf(engine, block, state);
    if (leaf) return leaf;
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
    if (block.kind === "countdown") return renderCountdown(engine, block);
    if (block.kind === "imageGrid") return renderImageGrid(engine, block);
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
  if (block.kind === "callout") return renderCallout(engine, block, childTree);
  if (block.kind === "toggle") return renderToggle(engine, block, childTree, state);
  if (block.kind === "section") return renderSection(engine, block, childTree);
  if (block.kind === "template") return renderTemplate(engine, block, childTree);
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
