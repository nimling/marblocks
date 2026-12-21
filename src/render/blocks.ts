import type { BlockId, Delta, MarBlock, MarDocument } from "../model/types";
import type { ReaderEngine } from "../reader/engine";
import { countdownDrawn, hostData, putHostData } from "../engine/hostData";
import type { MarBlockGuard } from "../types/marBlockEditor.types";
import { ARTICLE_TEASER_LIMIT } from "../model/schema";
import { childIds } from "../model/tree";
import { deltaText } from "../model/delta";
import { blockReadAs, pluginDrawFactories, type BlockDraw } from "../plugins";
import { blockAttrs, blockTag, headingMeta } from "./nodeProps";
import { mediaFraming } from "./mediaFrame";
import {
  el,
  icon,
  preventDefault,
  type RenderAttrs,
  type RenderChild,
  type RenderElement,
  type RenderEvents,
  type RenderNode,
  type RenderState,
  type RenderTree,
} from "./renderTypes";

/** What a block drawing reads from its surroundings: the engine, whether the document is being edited, and the class a block starts from. */
export interface DrawEnv {
  engine: ReaderEngine;
  editing: boolean;
  blockClass: (id: BlockId) => string;
  nest: (content: MarDocument | string) => ReaderEngine;
}

export const option = (block: MarBlock, name: string): string => String(block.options[name] ?? "");

export const rem = (px: number): string => `${px / 16}rem`;

export const contentOf = (block: MarBlock): Delta =>
  Array.isArray(block.content) ? block.content : [];

export const leafAttrs = (env: DrawEnv, block: MarBlock, className: string): RenderAttrs => ({
  ...blockAttrs(block, `${env.blockClass(block.id)} ${className}`),
  contenteditable: "false",
});

export const renderCodeFallback = (block: MarBlock): RenderElement =>
  el("pre", { "data-block-id": block.id }, [
    el("code", { class: `language-${String(block.options.language ?? "plaintext")}` }, [
      deltaText(contentOf(block)),
    ]),
  ]);

export const followLink = (env: DrawEnv) => (e: Event): void => {
  if (env.editing) e.preventDefault();
};

export const renderReadonlyBlock = (block: MarBlock, mode: string): RenderElement => {
  if (mode === "hidden") {
    return el("span", { "data-block-id": block.id, style: "display:none" });
  }
  const { icon: name, label, href } = blockReadAs(block.kind)?.meta(block) ?? { icon: "file", label: "", href: "" };
  const plain = mode === "icon" || !href;
  const inner: RenderChild[] = [icon(name, { style: "font-size:var(--mar-text-link-icon, 1.1429em)" }), el("span", {}, [label])];
  const linkEl = plain
    ? el("span", { class: "mar-be-readonly-link mar-be-readonly-plain" }, inner)
    : el("a", { class: "mar-be-readonly-link", href, target: "_blank", rel: "noopener" }, inner);
  return el("div", { "data-block-id": block.id, class: "mar-be-readonly", contenteditable: "false" }, [linkEl]);
};

export const renderEmpty = (variant: string, art: RenderChild[], title: string, hint: string): RenderElement =>
  el("div", { class: `mar-be-empty mar-be-empty-${variant}` }, [
    ...art,
    el("span", { class: "mar-be-empty-text" }, [
      el("span", { class: "mar-be-empty-title" }, [title]),
      el("span", { class: "mar-be-empty-hint" }, [hint]),
    ]),
  ]);


const EMPTY_HINT = "Set the source from the block menu";

const renderEmptyImage = (): RenderElement =>
  renderEmpty(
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

/** The caption of a block that carries one, drawn under it. Nothing when the block has no caption. */
export const renderCaption = (block: MarBlock, extra = ""): RenderElement | null => {
  const caption = option(block, "caption");
  const text = [caption, extra].filter(Boolean).join(" · ");
  return text ? el("div", { class: "mar-be-caption", contenteditable: "false" }, [text]) : null;
};

export const renderImage = (env: DrawEnv, block: MarBlock): RenderElement => {
  const o = block.options;
  const src = option(block, "src");
  const height = Number(o.height) || 0;
  const framing = mediaFraming(o);
  const cropX = Number(o.cropX ?? 0);
  const cropY = Number(o.cropY ?? 0);
  const cropScale = Number(o.cropScale ?? 1);
  const cropped = cropX !== 0 || cropY !== 0 || cropScale !== 1;
  const frame = [
    "mar-be-image-frame",
    o.fit === false && !framing.box && !framing.region ? "mar-be-image-frame-auto" : "",
    cropped || height || framing.box ? "mar-be-image-frame-cropped" : "",
    framing.box ? "mar-be-image-frame-shaped" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const box = [height ? `height:${rem(height)}` : "", framing.box].filter(Boolean).join(";");
  return el(
    "div",
    leafAttrs(env, block, ["mar-be-image", `mar-be-image-${String(o.align ?? "center")}`, framing.sizeClass].filter(Boolean).join(" ")),
    [
      src
        ? el("div", { class: frame, style: box || undefined }, [
            el("img", {
              src,
              style: framing.region
                ? framing.media
                : `object-fit:${String(o.objectFit ?? "cover")};transform:translate(${rem(cropX)}, ${rem(cropY)}) scale(${cropScale})`,
              draggable: "false",
              alt: option(block, "alt"),
              title: o.title ? String(o.title) : undefined,
            }),
          ])
        : env.editing
          ? renderEmptyImage()
          : null,
      renderCaption(block),
    ],
  );
};

export const renderCard = (
  env: DrawEnv,
  block: MarBlock,
  parts: { thumb?: string; image?: string; title: string; description?: string; meta?: string; inline?: boolean; label?: string },
  on?: RenderEvents,
): RenderElement =>
  el(
    "div",
    leafAttrs(env, block, parts.inline ? "mar-be-card mar-be-card-inline" : "mar-be-card"),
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
        parts.label ? el("span", { class: "mar-be-action mar-be-action-primary mar-be-card-action" }, [parts.label]) : null,
      ]),
    ],
    on,
  );

export interface GuardedDrawn {
  guard: MarBlockGuard;
  engine: ReaderEngine;
}

export const guardedDrawn = (env: DrawEnv, blockId: BlockId): GuardedDrawn | null | undefined => {
  const load = env.engine.config.resolveGuarded;
  return hostData<GuardedDrawn | null>(
    env.engine,
    blockId,
    "guarded",
    load &&
      (() =>
        load(blockId).then((found) => (found ? { guard: found.guard, engine: env.nest(found.content) } : null))),
  );
};

export const renderGuarded = (env: DrawEnv, block: MarBlock): RenderElement => {
  const drawn = guardedDrawn(env, block.id);
  const attrs = { ...blockAttrs(block, `${env.blockClass(block.id)} mar-be-guarded`), contenteditable: "false" };
  if (!drawn) return el("div", { ...attrs, hidden: true });
  return el("div", { ...attrs, title: drawn.guard.label, "data-guard": drawn.guard.id }, [
    el("div", { class: "mar-be-guarded-body", "data-nested-doc": "" }, [
      { type: "tree", key: "nested", ids: drawn.engine.doc.value.root, engine: drawn.engine },
    ]),
  ]);
};


/** The helpers a block plugin draws with. The plugin gets this from the entry that loaded it, so the helpers and the host data they read are the entry's own, once. */
export interface DrawKit {
  el: typeof el;
  icon: typeof icon;
  preventDefault: typeof preventDefault;
  blockAttrs: typeof blockAttrs;
  option: typeof option;
  rem: typeof rem;
  contentOf: typeof contentOf;
  leafAttrs: typeof leafAttrs;
  followLink: typeof followLink;
  renderEmpty: typeof renderEmpty;
  renderCard: typeof renderCard;
  renderCaption: typeof renderCaption;
  deltaText: typeof deltaText;
  childIds: typeof childIds;
  hostData: typeof hostData;
  putHostData: typeof putHostData;
  countdownDrawn: typeof countdownDrawn;
  mediaFraming: typeof mediaFraming;
  teaserLimit: typeof ARTICLE_TEASER_LIMIT;
}

export const drawKit: DrawKit = {
  el,
  icon,
  preventDefault,
  blockAttrs,
  option,
  rem,
  contentOf,
  leafAttrs,
  followLink,
  renderEmpty,
  renderCard,
  renderCaption,
  deltaText,
  childIds,
  hostData,
  putHostData,
  countdownDrawn,
  mediaFraming,
  teaserLimit: ARTICLE_TEASER_LIMIT,
};

const drawers = new Map<string, BlockDraw>();
const built = new Set<unknown>();

/** The drawing a loaded plugin gave a kind. A plugin's drawing is built once, from this entry's own kit. */
const drawerOf = (kind: string): BlockDraw | undefined => {
  for (const factory of pluginDrawFactories()) {
    if (built.has(factory)) continue;
    built.add(factory);
    for (const [drawnKind, draw] of Object.entries(factory(drawKit))) drawers.set(drawnKind, draw);
  }
  return drawers.get(kind);
};

const drawnByPlugin = (
  env: DrawEnv,
  block: MarBlock,
  state: RenderState,
  children: RenderTree | null,
): RenderNode | null => drawerOf(block.kind)?.({ env, block, state, children }) ?? null;

export const renderLeaf = (env: DrawEnv, block: MarBlock, state: RenderState): RenderNode | null => {
  switch (block.kind) {
    case "image":
      return renderImage(env, block);
    case "guarded":
      return renderGuarded(env, block);
    default:
      return drawnByPlugin(env, block, state, null);
  }
};
export const renderBlockTree = (
  engine: Pick<ReaderEngine, "doc" | "numbering">,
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

/** A block with no text of its own, drawn by its kind or, when nothing draws it, the bare element of its kind. */
export const renderLeafBlock = (env: DrawEnv, block: MarBlock, state: RenderState): RenderNode =>
  renderLeaf(env, block, state) ??
  el(blockTag(block), {
    ...blockAttrs(block, env.blockClass(block.id)),
    contenteditable: "false",
  });

/** A block whose content is text, drawn as text unless its kind draws more around it. */
export const renderDeltaBlock = (
  env: DrawEnv,
  block: MarBlock,
  state: RenderState,
  toggleHeading: () => void,
): RenderNode => {
  if (block.kind === "heading") {
    return el("div", { class: "mar-heading-wrap" }, [
      { type: "text", key: block.id, block, headingNumber: state.headingNumber },
      el(
        "button",
        {
          type: "button",
          contenteditable: "false",
          class: block.options.collapsed ? "mar-heading-toggle mar-heading-toggle-collapsed" : "mar-heading-toggle",
        },
        [icon("chevron-down", { size: "sm", style: "font-size:var(--mar-text-heading-icon, 1.2em)" })],
        { mousedown: preventDefault, click: toggleHeading },
        "toggle",
      ),
    ]);
  }

  return drawnByPlugin(env, block, state, null) ?? { type: "text", key: block.id, block };
};

export const renderTaskItem = (
  env: DrawEnv,
  block: MarBlock,
  childTree: RenderTree,
  update: (value: boolean) => void,
): RenderElement => {
  const checked = block.options.checked === true;
  return el(
    "li",
    {
      ...blockAttrs(block, env.blockClass(block.id)),
      "data-checked": checked ? "true" : "false",
    },
    [
      {
        type: "checkbox",
        key: "check",
        checked,
        disabled: !env.editing,
        attrs: { class: "mar-task-check", contenteditable: "false" },
        update,
      },
      el("div", { class: "mar-task-content" }, [childTree], undefined, "content"),
    ],
    undefined,
    block.id,
  );
};


/** A block that holds blocks and draws something around them, or null when its kind draws nothing of its own. */
export const renderContainer = (
  env: DrawEnv,
  block: MarBlock,
  childTree: RenderTree,
  state: RenderState,
): RenderNode | null => drawnByPlugin(env, block, state, childTree);

/** The sandboxed frame an html block is read in. */
export const renderHtmlFrame = (env: DrawEnv, block: MarBlock): RenderElement => {
  const html = String(block.options.html ?? "");
  const attrs = { ...blockAttrs(block, `${env.blockClass(block.id)} mar-be-html`), contenteditable: "false" };
  return el("div", attrs, [el("iframe", { class: "mar-be-html-frame", srcdoc: html, sandbox: "", loading: "lazy" })]);
};
