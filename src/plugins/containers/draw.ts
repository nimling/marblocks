import type { BlockId, MarBlock } from "../../model/types";
import type { DrawEnv, DrawKit } from "../../render/blocks";
import type { RenderAttrs, RenderElement, RenderNode, RenderState, RenderTree } from "../../render/renderTypes";
import type { BlockDraw } from "../types";

/** The drawing of the container kinds: callout, toggle, section, feature, actions, tabs, code group and component. */
export const drawContainers = (kit: DrawKit): Record<string, BlockDraw> => {
  const { el, icon, preventDefault, blockAttrs, option, followLink, childIds } = kit;

  const renderActions = (env: DrawEnv, block: MarBlock): RenderElement =>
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

  const renderFeature = (env: DrawEnv, block: MarBlock, childTree: RenderTree): RenderElement => {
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
        block.options.note ? el("div", { class: "mar-be-feature-note", contenteditable: "false" }, [String(block.options.note)]) : null,
      ]),
    ]);
  };

  const renderComponent = (env: DrawEnv, block: MarBlock, childTree: RenderTree): RenderElement =>
    el("div", blockAttrs(block, `${env.blockClass(block.id)} mar-be-component`), [
      el("div", { class: "mar-be-component-label", contenteditable: "false" }, [
        el("span", { class: "mar-be-component-kind" }, ["Component"]),
        el("span", { class: "mar-be-component-name" }, [String(block.options.component ?? "")]),
      ]),
      el("div", { class: "mar-be-component-body" }, [childTree]),
    ]);

  const renderTabs = (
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

  const renderCallout = (env: DrawEnv, block: MarBlock, childTree: RenderTree): RenderElement => {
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

  const renderToggle = (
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

  const renderSection = (env: DrawEnv, block: MarBlock, childTree: RenderTree): RenderElement => {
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

  const renderTabsOf = (env: DrawEnv, block: MarBlock, childTree: RenderTree, state: RenderState): RenderElement => {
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
    void childTree;
    return renderTabs(env, block, panels, state, block.kind === "tabs" ? "mar-be-tabs" : "mar-be-tabs mar-be-tabs-code");
  };

  const container =
    (render: (env: DrawEnv, block: MarBlock, childTree: RenderTree, state: RenderState) => RenderElement): BlockDraw =>
    ({ env, block, state, children }) =>
      children ? render(env, block, children, state) : null;

  const rowsOf = (block: MarBlock): Record<string, unknown>[] =>
    (Array.isArray(block.options.items) ? block.options.items : []).filter((item): item is Record<string, unknown> => !!item && typeof item === "object");

  const seriesOf = (item: Record<string, unknown>): number[] =>
    (Array.isArray(item.series) ? item.series : []).map(Number).filter((point) => Number.isFinite(point));

  /** The series of a figure as a chart drawn with plain elements: bars as columns, a line and an area as one clipped shape. */
  const renderChart = (series: number[], chart: string): RenderElement | null => {
    if (series.length < 2 || chart === "none") return null;
    const low = Math.min(...series);
    const span = Math.max(...series) - low || 1;
    const level = (point: number): number => Math.round(((point - low) / span) * 900) / 10;
    if (chart === "bars") {
      return el(
        "div",
        { class: "mar-be-metric-chart mar-be-metric-chart-bars", "aria-hidden": "true" },
        series.map((point, i) => el("span", { class: "mar-be-metric-bar", style: `height:${Math.max(4, level(point) + 10)}%` }, [], undefined, i)),
      );
    }
    const at = (i: number): number => Math.round((i / (series.length - 1)) * 1000) / 10;
    const top = series.map((point, i) => `${at(i)}% ${100 - level(point) - 5}%`);
    const shape =
      chart === "area"
        ? [...top, "100% 100%", "0% 100%"]
        : [...top, ...series.map((point, i) => `${at(i)}% ${100 - level(point) + 3}%`).reverse()];
    return el("div", { class: `mar-be-metric-chart mar-be-metric-chart-${chart === "area" ? "area" : "line"}`, "aria-hidden": "true" }, [
      el("span", { class: "mar-be-metric-shape", style: `clip-path:polygon(${shape.join(",")})` }),
    ]);
  };

  /** How a figure compares with the one before it: the change it names, or the one worked out from its previous value. */
  const renderChange = (item: Record<string, unknown>): RenderElement | null => {
    const named = item.change === undefined || item.change === "" ? Number.NaN : Number(item.change);
    const now = Number.parseFloat(String(item.value ?? ""));
    const before = item.previous === undefined || item.previous === "" ? Number.NaN : Number(item.previous);
    const change = Number.isFinite(named) ? named : Number.isFinite(now) && Number.isFinite(before) && before !== 0 ? ((now - before) / Math.abs(before)) * 100 : Number.NaN;
    if (!Number.isFinite(change)) return null;
    const direction = change > 0 ? "up" : change < 0 ? "down" : "flat";
    const amount = `${Math.round(Math.abs(change) * 10) / 10}%`;
    return el("div", { class: `mar-be-metric-change mar-be-metric-change-${direction}` }, [
      `${direction === "up" ? "▲" : direction === "down" ? "▼" : "•"} ${amount}`,
      Number.isFinite(before) ? el("span", { class: "mar-be-metric-previous" }, [` from ${String(item.previous)}`]) : null,
    ]);
  };

  const renderMetrics = (env: DrawEnv, block: MarBlock): RenderElement => {
    const items = rowsOf(block);
    const columns = Math.min(6, Math.max(1, Number(block.options.columns) || items.length || 1));
    const chart = String(block.options.chart ?? "line");
    return el(
      "div",
      { ...blockAttrs(block, `${env.blockClass(block.id)} mar-be-metrics`), contenteditable: "false", style: `--mar-metrics-columns:${columns}` },
      items.map((item, i) =>
        el(
          "div",
          { class: "mar-be-metric" },
          [
            el("div", { class: "mar-be-metric-value" }, [String(item.value ?? "")]),
            renderChange(item),
            item.label ? el("div", { class: "mar-be-metric-label" }, [String(item.label)]) : null,
            item.note ? el("div", { class: "mar-be-metric-note" }, [String(item.note)]) : null,
            renderChart(seriesOf(item), chart),
          ],
          undefined,
          i,
        ),
      ),
    );
  };

  const renderFacts = (env: DrawEnv, block: MarBlock): RenderElement => {
    const title = String(block.options.title ?? "");
    return el("div", { ...blockAttrs(block, `${env.blockClass(block.id)} mar-be-facts`), contenteditable: "false" }, [
      title ? el("div", { class: "mar-be-facts-title" }, [title]) : null,
      el(
        "dl",
        { class: "mar-be-facts-list" },
        rowsOf(block).flatMap((item, i) => [
          el("dt", { class: "mar-be-facts-label" }, [String(item.label ?? "")], undefined, `l${i}`),
          el("dd", { class: "mar-be-facts-value" }, [String(item.value ?? "")], undefined, `v${i}`),
        ]),
      ),
    ]);
  };

  return {
    metrics: ({ env, block }) => renderMetrics(env, block),
    facts: ({ env, block }) => renderFacts(env, block),
    actions: ({ env, block }) => renderActions(env, block),
    feature: container((env, block, childTree) => renderFeature(env, block, childTree)),
    component: container((env, block, childTree) => renderComponent(env, block, childTree)),
    callout: container((env, block, childTree) => renderCallout(env, block, childTree)),
    toggle: container(renderToggle),
    section: container((env, block, childTree) => renderSection(env, block, childTree)),
    tabs: container(renderTabsOf),
    codeGroup: container(renderTabsOf),
  };
};
