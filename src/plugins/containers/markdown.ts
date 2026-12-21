import type { MarBlock } from "../../model/types";
import type { MarkdownHooks, MarkdownReadKit, MarkdownWriteKit } from "../../formats/markdownHooks";

const CALLOUT_TYPES = new Set([
  "tip",
  "note",
  "warning",
  "info",
  "check",
  "abstract",
  "success",
  "question",
  "failure",
  "danger",
  "bug",
  "example",
  "quote",
  "highlight",
]);

const TAB_MARKER = /^::tab[ \t]+(.+?)[ \t]*$/;

const ACTION_LINE = /^\[([^\]]*)\]\(([^)\s]*)\)[ \t]*(\{.*\})?$/;

const tabsMd = (block: MarBlock, kit: MarkdownWriteKit): string =>
  kit.childIds(block)
    .map((tabId) => {
      const tab = kit.doc.blocks[tabId];
      if (!tab) return "";
      const label = kit.option(tab, "label");
      return [label ? `::tab ${label}` : "", kit.children(tab)].filter(Boolean).join("\n\n");
    })
    .filter(Boolean)
    .join("\n\n");

const calloutInfo = (block: MarBlock): string => {
  const title = block.options.title;
  const inline = String(block.options.inline ?? "");
  const flags = {
    ...(block.options.collapsible === true ? { collapsible: true } : {}),
    ...(block.options.open === true ? { open: true } : {}),
    ...(inline ? { inline } : {}),
  };
  return [title === "" ? '""' : String(title ?? ""), Object.keys(flags).length ? JSON.stringify(flags) : ""]
    .filter(Boolean)
    .join(" ");
};

const componentInfo = (block: MarBlock): string => {
  const keys = Object.keys(block.options);
  const name = block.options.component;
  if (keys.length === 1 && typeof name === "string" && name && !name.startsWith("{")) return name;
  return keys.length ? JSON.stringify(block.options) : "";
};

const actionsMd = (block: MarBlock): string =>
  (Array.isArray(block.options.items) ? (block.options.items as Record<string, unknown>[]) : [])
    .map(({ text, link, ...attrs }) => {
      const json = Object.keys(attrs).length ? JSON.stringify(attrs) : "";
      return `[${String(text ?? "")}](${String(link ?? "")})${json}`;
    })
    .join("\n");

const alertMd = (block: MarBlock, kit: MarkdownWriteKit): string => {
  const variant = kit.option(block, "variant") || "info";
  const inner = kit.children(block, 0);
  return [`> [!${variant.toUpperCase()}]`, ...inner.split("\n").map((l) => `> ${l}`)].join("\n");
};

const actionsFromMd = (text: string, kit: MarkdownReadKit): Record<string, unknown>[] =>
  text.split("\n").flatMap((line) => {
    const m = ACTION_LINE.exec(line.trim());
    return m ? [{ ...kit.json(m[3] ?? ""), text: m[1] ?? "", link: m[2] ?? "" }] : [];
  });

const tabsFromMd = (inner: string, kit: MarkdownReadKit): string[] => {
  const panels: { label: string; lines: string[] }[] = [];
  let closing: RegExp | null = null;
  for (const line of inner.split("\n")) {
    const marker = closing ? null : TAB_MARKER.exec(line);
    if (marker) {
      panels.push({ label: marker[1] ?? "", lines: [] });
      continue;
    }
    if (closing) {
      if (closing.test(line)) closing = null;
    } else {
      closing = kit.fenceClosing(line);
    }
    if (!panels.length) panels.push({ label: "", lines: [] });
    panels[panels.length - 1]?.lines.push(line);
  }
  return panels
    .filter((panel) => panel.label || panel.lines.some((line) => line.trim()))
    .map((panel) => {
      const text = panel.lines.join("\n").trim();
      return kit.put(kit.makeBlock("tab", panel.label ? { label: panel.label } : {}, text ? kit.parse(text) : []));
    });
};

const calloutFromInfo = (variant: string, info: string, kit: MarkdownReadKit): Record<string, unknown> => {
  const at = info.indexOf("{");
  const flags = at >= 0 ? kit.json(info.slice(at)) : {};
  const title = (at >= 0 ? info.slice(0, at) : info).trim();
  return {
    variant,
    ...(title ? { title: title === '""' ? "" : title } : {}),
    ...(flags.collapsible === true ? { collapsible: true } : {}),
    ...(flags.open === true ? { open: true } : {}),
    ...(flags.inline === "start" || flags.inline === "end" ? { inline: flags.inline } : {}),
  };
};

const optionsInfo = (options: Record<string, unknown>): string => (Object.keys(options).length ? JSON.stringify(options) : "");

export const containersMarkdown: MarkdownHooks = {
  write: {
    callout: {
      standard: alertMd,
      custom: (block, kit) => kit.wrap(kit.option(block, "variant") || "info", calloutInfo(block), kit.children(block)),
      natural: (block, kit) => {
        const variant = kit.option(block, "variant") || "info";
        if (kit.fence === "colon" || block.options.title != null || block.options.collapsible === true || kit.option(block, "inline")) {
          return kit.wrap(variant, calloutInfo(block), kit.children(block));
        }
        return alertMd(block, kit);
      },
    },
    toggle: {
      standard: (block, kit) => `<details>\n<summary>${kit.option(block, "summary")}</summary>\n\n${kit.children(block, 0)}\n\n</details>`,
      natural: (block, kit) =>
        kit.fence === "colon" ? kit.wrap("details", kit.option(block, "summary"), kit.children(block)) : kit.fenced(block),
    },
    tabs: {
      natural: (block, kit) => kit.wrap("tabs", optionsInfo(block.options), tabsMd(block, kit)),
    },
    component: {
      natural: (block, kit) => kit.wrap("component", componentInfo(block), kit.children(block)),
    },
    actions: {
      natural: (block, kit) =>
        kit.wrap("actions", optionsInfo(Object.fromEntries(Object.entries(block.options).filter(([key]) => key !== "items"))), actionsMd(block)),
    },
    codeGroup: {
      natural: (block, kit) => kit.wrap("code-group", optionsInfo(block.options), kit.children(block)),
    },
  },
  fence: ({ name, info, mark, inner }, kit) => {
    const children = (): string[] => (inner ? kit.parse(inner) : []);
    if (CALLOUT_TYPES.has(name)) return kit.makeBlock("callout", calloutFromInfo(name, info, kit), children());
    if (name === "details" && mark === ":") return kit.makeBlock("toggle", { summary: info }, children());
    if (name === "tabs") return kit.makeBlock("tabs", kit.json(info), inner ? tabsFromMd(inner, kit) : []);
    if (name === "component") {
      const options = info.startsWith("{") ? kit.json(info) : info ? { component: info } : {};
      return kit.makeBlock("component", options, children());
    }
    if (name === "code-group") return kit.makeBlock("codeGroup", kit.json(info), children());
    if (name === "actions") return kit.makeBlock("actions", { ...kit.json(info), items: actionsFromMd(inner, kit) });
    return null;
  },
  alert: (variant) => ({ kind: "callout", options: { variant } }),
};
