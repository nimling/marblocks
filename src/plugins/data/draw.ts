import type { BlockId, MarBlock } from "../../model/types";
import type { PollData, ReaderConfig } from "../../reader/config";
import type { MarArticleBlockRef } from "../../types/marBlockEditor.types";
import type { DrawEnv, DrawKit } from "../../render/blocks";
import type { RenderElement, RenderState } from "../../render/renderTypes";
import type { BlockDraw } from "../types";

type WeatherReading = Awaited<ReturnType<NonNullable<ReaderConfig["resolveWeather"]>>>;

/** The drawing of the data kinds: table of contents, page block, article, weather, countdown and poll. */
export const drawData = (kit: DrawKit): Record<string, BlockDraw> => {
  const {
    el, icon, option, preventDefault, leafAttrs, hostData, putHostData, countdownDrawn,
    deltaText, contentOf, childIds, followLink, renderEmpty, renderCard, teaserLimit,
  } = kit;

  const COUNTDOWN_LABELS = { days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds" };

  const renderCountdown = (env: DrawEnv, block: MarBlock): RenderElement => {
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

  const renderTableOfContents = (env: DrawEnv, block: MarBlock): RenderElement => {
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

  const renderPoll = (env: DrawEnv, block: MarBlock, state: RenderState): RenderElement => {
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

  const renderPageBlock = (env: DrawEnv, block: MarBlock): RenderElement => {
    const assetId = option(block, "assetId");
    const open = env.engine.config.onOpenPageBlock;
    return renderCard(
      env,
      block,
      { thumb: option(block, "icon") || "file", title: option(block, "label") || "Page", inline: true },
      assetId && open ? { click: () => open(assetId) } : undefined,
    );
  };

  const renderWeather = (env: DrawEnv, block: MarBlock): RenderElement => {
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

  const renderArticle = (env: DrawEnv, block: MarBlock): RenderElement => {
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
    const limit = teaserLimit[String(o.teaser ?? "long")];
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

  return {
    countdown: ({ env, block }) => renderCountdown(env, block),
    tableOfContents: ({ env, block }) => renderTableOfContents(env, block),
    poll: ({ env, block, state }) => renderPoll(env, block, state),
    pageBlock: ({ env, block }) => renderPageBlock(env, block),
    weather: ({ env, block }) => renderWeather(env, block),
    article: ({ env, block }) => renderArticle(env, block),
  };
};
