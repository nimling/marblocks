import type { BlockId, Delta, MarBlock, MarDocument } from "../model/types";
import type { PollData, ReaderConfig } from "../reader/config";
import type { ReaderEngine } from "../reader/engine";
import { countdownDrawn, hostData, putHostData } from "../engine/hostData";
import type { MarArticleBlockRef, MarBlockGuard } from "../types/marBlockEditor.types";
import { ARTICLE_TEASER_LIMIT } from "../model/schema";
import { childIds } from "../model/tree";
import { deltaText } from "../model/delta";
import { blockAttrs, blockTag, headingMeta, readonlyMeta } from "./nodeProps";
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

export const renderActions = (env: DrawEnv, block: MarBlock): RenderElement =>
  el(
    "div",
    {
      ...blockAttrs(block, `${env.blockClass(block.id)} mar-be-actions`),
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
          { click: followLink(env) },
          i,
        ),
    ),
  );

export const renderFeatureIcon = (source: string): RenderElement | null => {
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

export const renderFeature = (env: DrawEnv, block: MarBlock, childTree: RenderTree): RenderElement => {
  const title = String(block.options.title ?? "");
  const link = String(block.options.link ?? "");
  return el("div", blockAttrs(block, `${env.blockClass(block.id)} mar-be-feature`), [
    renderFeatureIcon(String(block.options.icon ?? "")),
    el("div", { class: "mar-be-feature-content" }, [
      title
        ? el("h3", { class: "mar-be-feature-title", contenteditable: "false" }, [
            link ? el("a", { href: link }, [title], { click: followLink(env) }) : title,
          ])
        : null,
      el("div", { class: "mar-be-feature-body" }, [childTree]),
    ]),
  ]);
};

export const renderComponent = (env: DrawEnv, block: MarBlock, childTree: RenderTree): RenderElement =>
  el("div", blockAttrs(block, `${env.blockClass(block.id)} mar-be-component`), [
    el("div", { class: "mar-be-component-label", contenteditable: "false" }, [
      el("span", { class: "mar-be-component-kind" }, ["Component"]),
      el("span", { class: "mar-be-component-name" }, [String(block.options.component ?? "")]),
    ]),
    el("div", { class: "mar-be-component-body" }, [childTree]),
  ]);

export const renderTabs = (
  env: DrawEnv,
  block: MarBlock,
  panels: { id: BlockId; label: string; attrs: RenderAttrs; body: RenderNode }[],
  state: RenderState,
  className: string,
): RenderElement => {
  const current = Math.min(state.active, Math.max(0, panels.length - 1));
  return el("div", blockAttrs(block, `${env.blockClass(block.id)} ${className}`), [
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

export const renderReadonlyBlock = (block: MarBlock, mode: string): RenderElement => {
  if (mode === "hidden") {
    return el("span", { "data-block-id": block.id, style: "display:none" });
  }
  const { icon: name, label, href } = readonlyMeta(block);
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

export const renderEmptyMedia = (kind: string): RenderElement => {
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

export const renderCallout = (env: DrawEnv, block: MarBlock, childTree: RenderTree): RenderElement => {
  const variant = String(block.options.variant ?? "info");
  const fallback = variant.charAt(0).toUpperCase() + variant.slice(1);
  const title = block.options.title == null ? fallback : String(block.options.title);
  const inline = option(block, "inline");
  const collapsible = block.options.collapsible === true;
  const attrs = blockAttrs(
    block,
    [
      env.blockClass(block.id),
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

export const renderToggle = (
  env: DrawEnv,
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
        env.blockClass(block.id),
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

export const renderSection = (env: DrawEnv, block: MarBlock, childTree: RenderTree): RenderElement => {
  const locked = block.edit === "lockBlock" || block.edit === "locked";
  return el(
    "div",
    blockAttrs(
      block,
      `${env.blockClass(block.id)} mar-be-section${locked ? " mar-be-section-locked" : ""}`,
    ),
    [
      el("div", { class: "mar-be-section-head", contenteditable: "false" }, [
        el("span", { class: "mar-be-section-heading" }, [option(block, "heading")]),
      ]),
      el("div", { class: "mar-be-section-body" }, [childTree]),
    ],
  );
};

export const renderTemplate = (env: DrawEnv, block: MarBlock, childTree: RenderTree | null): RenderElement => {
  const reference = el("span", { class: "mar-be-template-ref", contenteditable: "false" }, [
    el("span", { class: "mar-be-template-open" }, [childTree ? "{range ." : "{."]),
    el("span", { class: "mar-be-template-field-text" }, [option(block, "field")]),
    el("span", { class: "mar-be-template-close" }, ["}"]),
  ]);
  if (!childTree) return el("div", leafAttrs(env, block, "mar-be-template mar-be-template-leaf"), [reference]);
  return el(
    "div",
    blockAttrs(block, `${env.blockClass(block.id)} mar-be-template mar-be-template-repeat`),
    [reference, el("div", { class: "mar-be-template-body" }, [childTree])],
  );
};

export const renderBreak = (env: DrawEnv, block: MarBlock): RenderElement => {
  const mode = String(block.options.mode ?? "always");
  const effective = mode === "auto" ? env.engine.doc.value.page.break.mode : mode;
  return el(
    "div",
    {
      ...leafAttrs(env, block, `mar-be-break mar-be-break-${effective}`),
      style: `break-after:${effective === "always" ? "page" : effective}`,
    },
    [el("span", { class: "mar-be-break-rule" }), el("span", { class: "mar-be-break-rule" })],
  );
};

export const renderImage = (env: DrawEnv, block: MarBlock): RenderElement => {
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
    leafAttrs(env, block, `mar-be-image mar-be-image-${String(o.align ?? "center")}`),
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
        : env.editing
          ? renderEmptyMedia("image")
          : null,
    ],
  );
};

export const renderImageGrid = (env: DrawEnv, block: MarBlock): RenderElement => {
  const o = block.options;
  const columns = Math.min(6, Math.max(1, Number(o.columns) || 3));
  const rows = Math.min(6, Math.max(1, Number(o.rows) || 2));
  const gap = Math.max(0, Number(o.gap) || 0);
  const radius = Math.max(0, Number(o.radius) || 0);
  const showTitle = o.showTitle !== false;
  const images = Array.isArray(o.images) ? (o.images as string[]) : [];
  return el(
    "div",
    showTitle ? { class: "mar-be-image-grid" } : leafAttrs(env, block, "mar-be-image-grid"),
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

export const renderCountdown = (env: DrawEnv, block: MarBlock): RenderElement => {
  const labels = env.engine.config.countdownLabels ?? COUNTDOWN_LABELS;
  const background = String(block.options.background ?? "none");
  const step = Number(background.split("-")[1]);
  const image = option(block, "backgroundImage");
  const date = new Date(option(block, "target"));
  const total = Number.isNaN(date.getTime()) ? 0 : Math.max(0, Math.floor((date.getTime() - Date.now()) / 1000));
  if (total > 0) countdownDrawn(env.engine);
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

export const renderTableOfContents = (env: DrawEnv, block: MarBlock): RenderElement => {
  const doc = env.engine.doc.value;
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
  return el("div", leafAttrs(env, block, "mar-toc-anchor"), [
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

export const renderPoll = (env: DrawEnv, block: MarBlock, state: RenderState): RenderElement => {
  const pollId = option(block, "pollId");
  const { resolvePoll, votePoll } = env.engine.config;
  const input = `poll:${pollId}`;
  const data = pollId
    ? hostData<PollData>(env.engine, block.id, input, resolvePoll && (() => resolvePoll(pollId)))
    : undefined;
  const options = data?.options ?? (Array.isArray(block.options.options) ? (block.options.options as string[]) : []);
  const votes = data?.votes ?? [];
  const total = votes.reduce((sum, count) => sum + count, 0);
  const picked = data?.userVoteIndex ?? state.active - 1;
  const closed = data?.status === "closed";
  const results = !!data && (picked >= 0 || closed);
  const locked = env.editing || !votePoll || !pollId || picked >= 0 || closed;
  const percent = (index: number): number => (total ? Math.round(((votes[index] ?? 0) / total) * 100) : 0);
  return el("div", leafAttrs(env, block, "mar-be-poll"), [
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
                    (next) => putHostData(env.engine, block.id, input, next),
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

export const renderInput = (
  env: DrawEnv,
  block: MarBlock,
  field: RenderElement,
  frozen = env.editing,
): RenderElement =>
  el("div", leafAttrs(env, block, "mar-be-input"), [
    el("div", { class: "mar-be-input-head" }, [
      el("span", { class: "mar-be-input-label" }, [
        option(block, "label"),
        block.options.required === true ? el("span", { class: "mar-be-input-required" }, ["*"]) : null,
      ]),
    ]),
    el("div", { class: frozen ? "mar-be-input-freeze" : "mar-be-input-field" }, [field]),
  ]);

export const renderTextInput = (env: DrawEnv, block: MarBlock): RenderElement => {
  const attrs: RenderAttrs = {
    class: "mar-be-input-control",
    name: option(block, "key") || undefined,
    required: block.options.required === true,
    disabled: env.editing || block.options.interactive === false,
  };
  return renderInput(
    env,
    block,
    block.options.multiline === true
      ? el("textarea", { ...attrs, rows: 3 })
      : el("input", { ...attrs, type: "text" }),
  );
};

export const renderChoiceInput = (env: DrawEnv, block: MarBlock): RenderElement => {
  const choices = Array.isArray(block.options.options) ? (block.options.options as string[]) : [];
  const target = option(block, "target");
  const disabled = env.editing || block.options.interactive === false;
  const name = option(block, "key") || block.id;
  if (target) {
    return renderInput(
    env,
      block,
      el("select", { class: "mar-be-input-control", name, disabled: true }, [
        el("option", {}, [target.charAt(0).toUpperCase() + target.slice(1)]),
      ]),
    );
  }
  return renderInput(
    env,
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

export const renderRatingInput = (env: DrawEnv, block: MarBlock): RenderElement => {
  const max = Math.min(10, Math.max(2, Number(block.options.max) || 5));
  return renderInput(
    env,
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

export const renderMeetingNotes = (env: DrawEnv, block: MarBlock): RenderElement => {
  const transcript = option(block, "transcript");
  const recId = option(block, "recId");
  const recording = recId ? env.engine.config.resolveRecordingUrl?.(recId) ?? "" : "";
  return el("div", leafAttrs(env, block, "mar-be-rec-readonly"), [
    el("div", { class: "mar-be-rec-readonly-title" }, ["Transcript"]),
    recording ? el("audio", { src: recording, controls: true, preload: "none" }) : null,
    transcript ? el("div", { class: "mar-be-rec-readonly-text" }, [transcript]) : null,
  ]);
};

export const renderVideo = (env: DrawEnv, block: MarBlock): RenderElement => {
  const src = option(block, "src");
  const height = Number(block.options.height) || 0;
  return el("div", leafAttrs(env, block, "mar-be-video"), [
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

export const renderAudio = (env: DrawEnv, block: MarBlock): RenderElement => {
  const src = option(block, "src");
  const title = option(block, "title") || option(block, "name");
  const description = option(block, "description");
  const cover = option(block, "cover");
  if (!src) return el("div", leafAttrs(env, block, "mar-be-audio"), [renderEmptyMedia("audio")]);
  return el("div", leafAttrs(env, block, "mar-be-audio"), [
    cover ? el("img", { class: "mar-be-audio-cover", src: cover, alt: "" }) : null,
    el("div", { class: "mar-be-audio-body" }, [
      title ? el("div", { class: "mar-be-audio-title" }, [title]) : null,
      description ? el("div", { class: "mar-be-audio-description" }, [description]) : null,
      el("audio", { src, controls: true, preload: "metadata" }),
    ]),
  ]);
};

export const renderFrame = (
  env: DrawEnv,
  block: MarBlock,
  src: string,
  title: string,
  caption: RenderChild = null,
  fixed = false,
): RenderElement => {
  const height = Number(block.options.height) || 384;
  return el("div", leafAttrs(env, block, "mar-be-frame"), [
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

export const renderMap = (env: DrawEnv, block: MarBlock): RenderElement => {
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
    env,
    block,
    `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`,
    label || address || "Map",
    caption,
    block.options.interactive !== true,
  );
};

export const renderCard = (
  env: DrawEnv,
  block: MarBlock,
  parts: { thumb?: string; image?: string; title: string; description?: string; meta?: string; inline?: boolean },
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
      ]),
    ],
    on,
  );

export const renderLink = (env: DrawEnv, block: MarBlock): RenderElement => {
  const url = option(block, "url");
  if (!url) return el("div", leafAttrs(env, block, "mar-be-card"), [renderEmptyMedia(block.kind)]);
  const host = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i.exec(url)?.[1] ?? url;
  const resolve = env.engine.config.resolveLinkPreview;
  const preview = hostData<Record<string, unknown>>(env.engine, block.id, `link:${url}`, resolve && (() => resolve(url)));
  const text = (name: string): string => (typeof preview?.[name] === "string" ? (preview[name] as string) : "");
  return renderCard(env, block, {
    thumb: "globe",
    image: text("imageUrl") || undefined,
    title: text("title") || host,
    description: text("description") || url,
    meta: preview ? host : undefined,
    inline: block.options.display !== "card",
  });
};

export const renderFile = (env: DrawEnv, block: MarBlock): RenderElement => {
  const assetId = option(block, "assetId");
  if (!assetId && !option(block, "url")) {
    return el("div", leafAttrs(env, block, "mar-be-card"), [renderEmptyMedia("file")]);
  }
  const open = env.engine.config.openAsset;
  return renderCard(
    env,
    block,
    { thumb: "file", title: option(block, "name") || "File", meta: option(block, "mimeType"), inline: true },
    assetId && open ? { click: () => open(assetId) } : undefined,
  );
};

export const renderPageBlock = (env: DrawEnv, block: MarBlock): RenderElement => {
  const assetId = option(block, "assetId");
  const open = env.engine.config.onOpenPageBlock;
  return renderCard(
    env,
    block,
    { thumb: option(block, "icon") || "file", title: option(block, "label") || "Page", inline: true },
    assetId && open ? { click: () => open(assetId) } : undefined,
  );
};

type WeatherReading = Awaited<ReturnType<NonNullable<ReaderConfig["resolveWeather"]>>>;

export const renderWeather = (env: DrawEnv, block: MarBlock): RenderElement => {
  const lat = Number(block.options.lat ?? 0);
  const lng = Number(block.options.lng ?? 0);
  const resolve = env.engine.config.resolveWeather;
  const reading = hostData<WeatherReading>(
    env.engine,
    block.id,
    `weather:${lat},${lng}`,
    resolve && (() => resolve({ lat, lng })),
  );
  return renderCard(env, block, {
    thumb: reading?.icon || "cloud-sun",
    title: option(block, "label") || option(block, "address") || "Weather",
    description: reading
      ? [`${reading.temperature}${reading.unit ?? "°"}`, reading.summary].filter(Boolean).join(" · ")
      : `${lat}, ${lng}`,
    inline: block.options.variant === "inline",
  });
};

export const renderArticle = (env: DrawEnv, block: MarBlock): RenderElement => {
  const o = block.options;
  const articleId = option(block, "articleId");
  const resolve = env.engine.config.resolveArticle;
  const entry = articleId
    ? hostData<MarArticleBlockRef>(env.engine, block.id, `article:${articleId}`, resolve && (() => resolve(articleId)))
    : undefined;
  const title = entry?.title ?? option(block, "title");
  if (!articleId && !title) {
    return el("div", leafAttrs(env, block, "mar-be-card"), [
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
  const open = env.engine.config.onOpenArticle;
  return el(
    "div",
    leafAttrs(env, block, "mar-be-card mar-be-article"),
    [
      image ? el("img", { class: "mar-be-card-image", src: image, alt: "" }) : null,
      el("div", { class: "mar-be-card-body" }, [
        el("div", { class: "mar-be-card-title" }, [
          url && (links === "all" || links === "title")
            ? el("a", { href: url }, [title], { click: followLink(env) })
            : title,
        ]),
        teaser ? el("div", { class: "mar-be-card-description" }, [teaser]) : null,
        meta ? el("div", { class: "mar-be-card-meta" }, [meta]) : null,
        url && (links === "all" || links === "more")
          ? el("a", { class: "mar-be-readonly-link", href: url }, ["Read more"], { click: followLink(env) })
          : null,
      ]),
    ],
    articleId && open && !env.editing ? { click: () => open(articleId) } : undefined,
  );
};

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

export const renderLeaf = (env: DrawEnv, block: MarBlock, state: RenderState): RenderElement | null => {
  switch (block.kind) {
    case "break":
      return renderBreak(env, block);
    case "image":
      return renderImage(env, block);
    case "video":
      return renderVideo(env, block);
    case "audio":
      return renderAudio(env, block);
    case "pdf":
      return renderFrame(env, block, option(block, "src"), option(block, "name") || "PDF");
    case "embed":
      return renderFrame(env, block, option(block, "url"), "Embed");
    case "map":
      return renderMap(env, block);
    case "file":
      return renderFile(env, block);
    case "bookmark":
    case "linkPreview":
      return renderLink(env, block);
    case "pageBlock":
      return renderPageBlock(env, block);
    case "article":
      return renderArticle(env, block);
    case "weather":
      return renderWeather(env, block);
    case "tableOfContents":
      return renderTableOfContents(env, block);
    case "template":
      return renderTemplate(env, block, null);
    case "poll":
      return renderPoll(env, block, state);
    case "textInput":
      return renderTextInput(env, block);
    case "choiceInput":
      return renderChoiceInput(env, block);
    case "ratingInput":
      return renderRatingInput(env, block);
    case "meetingNotes":
      return renderMeetingNotes(env, block);
    case "guarded":
      return renderGuarded(env, block);
    default:
      return null;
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

/** A block with no text of its own: the actions row, a leaf, or the bare element of its kind. */
export const renderLeafBlock = (env: DrawEnv, block: MarBlock, state: RenderState): RenderElement => {
  if (block.kind === "actions") return renderActions(env, block);
  return (
    renderLeaf(env, block, state) ??
    el(blockTag(block), {
      ...blockAttrs(block, env.blockClass(block.id)),
      contenteditable: "false",
    })
  );
};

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
  if (block.kind === "countdown") return renderCountdown(env, block);
  if (block.kind === "imageGrid") return renderImageGrid(env, block);
  return { type: "text", key: block.id, block };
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
): RenderElement | null => {
  if (block.kind === "feature") return renderFeature(env, block, childTree);
  if (block.kind === "component") return renderComponent(env, block, childTree);
  if (block.kind === "callout") return renderCallout(env, block, childTree);
  if (block.kind === "toggle") return renderToggle(env, block, childTree, state);
  if (block.kind === "section") return renderSection(env, block, childTree);
  if (block.kind === "template") return renderTemplate(env, block, childTree);
  if (block.kind === "tabs" || block.kind === "codeGroup") {
    const children = childIds(block)
      .map((id) => env.engine.doc.value.blocks[id])
      .filter((child): child is MarBlock => child !== undefined);
    const panels =
      block.kind === "tabs"
        ? children.map((tab) => ({
            id: tab.id,
            label: String(tab.options.label ?? ""),
            attrs: blockAttrs(tab, `${env.blockClass(tab.id)} mar-be-tabs-panel`) as RenderAttrs,
            body: { type: "tree", ids: childIds(tab) } as RenderNode,
          }))
        : children.map((code) => ({
            id: code.id,
            label: String(code.options.title || code.options.language || "text"),
            attrs: { class: "mar-be-tabs-panel" } as RenderAttrs,
            body: { type: "block", key: code.id, block: code } as RenderNode,
          }));
    return renderTabs(env, block, panels, state, block.kind === "tabs" ? "mar-be-tabs" : "mar-be-tabs mar-be-tabs-code");
  }
  return null;
};

/** The sandboxed frame an html block is read in. */
export const renderHtmlFrame = (env: DrawEnv, block: MarBlock): RenderElement => {
  const html = String(block.options.html ?? "");
  const attrs = { ...blockAttrs(block, `${env.blockClass(block.id)} mar-be-html`), contenteditable: "false" };
  return el("div", attrs, [el("iframe", { class: "mar-be-html-frame", srcdoc: html, sandbox: "", loading: "lazy" })]);
};
