import { CORE_SCHEMA, DUMP_SCHEMA, Schema, dump, load, realMapTag, timestampTag } from "js-yaml";
import type {
  BlockId,
  Delta,
  FrontmatterEntry,
  MarBlock,
  MarBlockKind,
  MarDocument,
} from "../model/types";
import { deltaText, hasMark, isRefOp, isTextOp, linkOf, sliceDelta, textOp, refOp } from "../model/delta";
import { childIds } from "../model/tree";
import { isTextKind, makeBlock, makeDocument } from "../model/schema";
import { fitBlocks } from "../model/normalize";

type Blocks = Record<BlockId, MarBlock>;

type Fence = "colon" | "backtick";

const option = (block: MarBlock, key: string): string => String(block.options[key] ?? "");

const deltaOf = (block: MarBlock | undefined): Delta =>
  block && Array.isArray(block.content) ? block.content : [];

const inlineToMd = (content: Delta): string =>
  content
    .map((op) => {
      if (isRefOp(op)) {
        const attrs = op.attrs ?? {};
        if (op.insert.ref === "break") return "  \n";
        if (op.insert.ref === "image") {
          const img = `![${String(attrs.alt ?? "")}](${String(attrs.src ?? "")})`;
          const imgHref = String(attrs.href ?? "");
          return imgHref ? `[${img}](${imgHref})` : img;
        }
        const label = String(attrs.label ?? "");
        const href = String(attrs.href ?? "");
        const type = String(attrs.type ?? "");
        if (!href) return `@${label}`;
        return type ? `[@${label}](${href} "${type}")` : `[@${label}](${href})`;
      }
      if (!isTextOp(op)) return "";
      let text = op.insert;
      if (hasMark(op, "code")) text = "`" + text + "`";
      if (hasMark(op, "bold")) text = `**${text}**`;
      if (hasMark(op, "italic")) text = `*${text}*`;
      if (hasMark(op, "strike")) text = `~~${text}~~`;
      const link = linkOf(op);
      if (link) text = `[${text}](${link.href})`;
      return text;
    })
    .join("");

const childrenMd = (doc: MarDocument, block: MarBlock, depth: number, fence: Fence): string =>
  childIds(block)
    .map((id) => blockToMd(doc, id, depth, fence))
    .join("\n\n");

export const MARKDOWN_FENCED_BLOCKS = new Set([
  "titleBlock",
  "video",
  "audio",
  "pdf",
  "file",
  "bookmark",
  "linkPreview",
  "embed",
  "pageBlock",
  "article",
  "map",
  "tableOfContents",
  "meetingNotes",
  "weather",
  "poll",
  "countdown",
  "imageGrid",
  "textInput",
  "choiceInput",
  "ratingInput",
  "toggle",
  "section",
  "template",
  "columnList",
  "column",
  "features",
  "feature",
  "actions",
  "cards",
  "codeGroup",
  "tabs",
  "component",
  "break",
]);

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
]);

const fenceRun = (runs: string[] | null, mark: string): string => {
  let longest = 0;
  for (const run of runs ?? []) longest = Math.max(longest, run.trim().length);
  return mark.repeat(Math.max(3, longest + 1));
};

const fenceWrap = (name: string, info: string, body: string, fence: Fence): string => {
  const mark = fence === "colon" ? ":" : "`";
  const ticks = fenceRun(body.match(new RegExp(`^[ \\t]*${mark}+`, "gm")), mark);
  const head = `${ticks}${name}${info ? ` ${info}` : ""}`;
  return body ? `${head}\n${body}\n${ticks}` : `${head}\n${ticks}`;
};

const tabsMd = (doc: MarDocument, block: MarBlock, depth: number, fence: Fence): string =>
  childIds(block)
    .map((tabId) => {
      const tab = doc.blocks[tabId];
      if (!tab) return "";
      const label = option(tab, "label");
      return [label ? `::tab ${label}` : "", childrenMd(doc, tab, depth, fence)]
        .filter(Boolean)
        .join("\n\n");
    })
    .filter(Boolean)
    .join("\n\n");

const calloutInfo = (block: MarBlock): string => {
  const title = block.options.title;
  const inline = option(block, "inline");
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

const fenceMd = (doc: MarDocument, block: MarBlock, depth: number, fence: Fence): string => {
  const actions = block.kind === "actions";
  const body = actions
    ? actionsMd(block)
    : isTextKind(block.kind)
      ? inlineToMd(deltaOf(block))
      : childrenMd(doc, block, depth, fence);
  const options = actions
    ? Object.fromEntries(Object.entries(block.options).filter(([key]) => key !== "items"))
    : block.options;
  const keys = Object.keys(options);
  return fenceWrap(
    block.kind === "codeGroup" ? "code-group" : block.kind,
    keys.length ? JSON.stringify(options) : "",
    body,
    fence,
  );
};

const blockToMd = (doc: MarDocument, id: BlockId, depth: number, fence: Fence): string => {
  const block = doc.blocks[id];
  if (!block) return "";
  const pad = "  ".repeat(depth);
  switch (block.kind) {
    case "paragraph":
      return pad + inlineToMd(deltaOf(block));
    case "heading":
      return `${"#".repeat(Number(block.options.level) || 1)} ${inlineToMd(deltaOf(block))}`;
    case "blockquote":
      return childIds(block)
        .map((childId) => `> ${blockToMd(doc, childId, 0, fence)}`)
        .join("\n");
    case "bulletList":
    case "orderedList":
    case "taskList":
      return childIds(block)
        .map((itemId, i) => {
          const item = doc.blocks[itemId];
          const marker =
            block.kind === "orderedList"
              ? `${i + 1}.`
              : block.kind === "taskList"
                ? item?.options.checked
                  ? "- [x]"
                  : "- [ ]"
                : "-";
          const inner = item
            ? childIds(item)
                .map((childId) => blockToMd(doc, childId, 0, fence))
                .join("\n\n")
            : "";
          const [head = "", ...rest] = inner.split("\n");
          return [
            `${pad}${marker} ${head}`,
            ...rest.map((l) => (l.trim() ? `${pad}  ${l}` : "")),
          ].join("\n");
        })
        .join("\n");
    case "codeBlock": {
      const code = deltaText(deltaOf(block));
      const ticks = fenceRun(code.match(/`+/g), "`");
      const title = option(block, "title");
      return `${ticks}${option(block, "language")}${title ? ` ${JSON.stringify({ title })}` : ""}\n${code}\n${ticks}`;
    }
    case "horizontalRule":
      return "---";
    case "table":
      return childIds(block)
        .map((rowId, i) => {
          const row = doc.blocks[rowId];
          const cells = row
            ? childIds(row).map((cellId) => {
                const cell = doc.blocks[cellId];
                if (!cell) return "";
                return inlineToMd(
                  childIds(cell).flatMap((paraId) => deltaOf(doc.blocks[paraId])),
                ).replace(/\|/g, "\\|");
              })
            : [];
          const line = `| ${cells.join(" | ")} |`;
          if (i === 0) {
            const sep = `| ${cells.map(() => "---").join(" | ")} |`;
            return `${line}\n${sep}`;
          }
          return line;
        })
        .join("\n");
    case "image":
      return `![](${option(block, "src")})`;
    case "html":
      return option(block, "html");
    case "callout": {
      const variant = option(block, "variant") || "info";
      if (fence === "colon" || block.options.title != null || block.options.collapsible === true || option(block, "inline")) {
        return fenceWrap(variant, calloutInfo(block), childrenMd(doc, block, depth, fence), fence);
      }
      const inner = childrenMd(doc, block, 0, fence);
      return [`> [!${variant.toUpperCase()}]`, ...inner.split("\n").map((l) => `> ${l}`)].join("\n");
    }
    case "toggle":
      return fence === "colon"
        ? fenceWrap("details", option(block, "summary"), childrenMd(doc, block, depth, fence), fence)
        : fenceMd(doc, block, depth, fence);
    case "tabs":
      return fenceWrap(
        "tabs",
        Object.keys(block.options).length ? JSON.stringify(block.options) : "",
        tabsMd(doc, block, depth, fence),
        fence,
      );
    case "component":
      return fenceWrap("component", componentInfo(block), childrenMd(doc, block, depth, fence), fence);
    default:
      return MARKDOWN_FENCED_BLOCKS.has(block.kind)
        ? fenceMd(doc, block, depth, fence)
        : childrenMd(doc, block, depth, fence);
  }
};

export const marBlockRangeToMarkdown = (
  block: MarBlock,
  from: number,
  to: number,
): string => inlineToMd(sliceDelta(deltaOf(block), from, to));

export const marBlockToMarkdown = (
  block: MarBlock,
  doc: MarDocument,
  { fence = "colon" }: { fence?: Fence } = {},
): string => blockToMd(doc, block.id, 0, fence);

const YAML_LOAD_SCHEMA = CORE_SCHEMA.withTags(realMapTag);
const YAML_DUMP_SCHEMA = new Schema(DUMP_SCHEMA.tags.filter((tag) => tag !== timestampTag)).withTags(
  realMapTag,
);

const frontmatterToMd = (entries: FrontmatterEntry[]): string =>
  entries.length
    ? `---\n${dump(new Map(entries.map(({ key, value }) => [key, value])), {
        indent: 2,
        schema: YAML_DUMP_SCHEMA,
      })}---`
    : "";

export const marDocumentToMarkdown = (
  doc: MarDocument,
  { fence = "colon" }: { fence?: Fence } = {},
): string =>
  [frontmatterToMd(doc.frontmatter ?? []), ...doc.root.map((id) => blockToMd(doc, id, 0, fence))]
    .filter((s) => s !== "")
    .join("\n\n");

const inlineFromMd = (text: string): Delta => {
  const out: Delta = [];
  const re = /\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^)]+)\)|!\[([^\]]*)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|~~([^~]+)~~|\[([^\]]+)\]\(([^)"]*?)(?:\s+"([^"]*)")?\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(textOp(text.slice(last, m.index)));
    if (m[2] != null) out.push(refOp("image", { src: m[2], alt: m[1] ?? "", href: m[3] ?? "" }));
    else if (m[5] != null) out.push(refOp("image", { src: m[5], alt: m[4] ?? "", href: "" }));
    else if (m[6] != null) out.push(textOp(m[6], { bold: true }));
    else if (m[7] != null) out.push(textOp(m[7], { italic: true }));
    else if (m[8] != null) out.push(textOp(m[8], { code: true }));
    else if (m[9] != null) out.push(textOp(m[9], { strike: true }));
    else if (m[10] != null) {
      const target = m[11] ?? "";
      const title = m[12];
      if (m[10].startsWith("@"))
        out.push(
          refOp("mention", {
            id: "",
            label: m[10].slice(1),
            href: target,
            ...(title ? { type: title } : {}),
          }),
        );
      else out.push(textOp(m[10], { link: { href: target } }));
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(textOp(text.slice(last)));
  return out;
};

const LIST_ITEM = /^(?:([-*])|(\d+)\.)[ \t]+(.*)$/;
const TASK_TEXT = /^\[([ xX])\][ \t]+(.*)$/;
const CONTINUATION = /^(?: {2,}|\t)/;

const listItemOf = (
  line: string,
): { kind: MarBlockKind; checked: boolean; text: string } | null => {
  const m = LIST_ITEM.exec(line);
  if (!m) return null;
  const text = m[3] ?? "";
  if (m[2] != null) return { kind: "orderedList", checked: false, text };
  const task = TASK_TEXT.exec(text);
  if (task) return { kind: "taskList", checked: task[1] !== " ", text: task[2] ?? "" };
  return { kind: "bulletList", checked: false, text };
};

const jsonObject = (text: string): Record<string, unknown> => {
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
};

const ACTION_LINE = /^\[([^\]]*)\]\(([^)\s]*)\)[ \t]*(\{.*\})?$/;

const actionsFromMd = (text: string): Record<string, unknown>[] =>
  text.split("\n").flatMap((line) => {
    const m = ACTION_LINE.exec(line.trim());
    return m ? [{ ...jsonObject(m[3] ?? ""), text: m[1] ?? "", link: m[2] ?? "" }] : [];
  });

const put = (blocks: Blocks, block: MarBlock): BlockId => {
  blocks[block.id] = block;
  return block.id;
};

const fenceOf = (
  line: string,
): { mark: string; name: string; info: string; closing: RegExp } | null => {
  const m =
    /^(`{3,})[ \t]*([^\s`]*)[ \t]*(.*)$/.exec(line) ??
    /^(:{3,})[ \t]*([^\s:{]+)[ \t]*(.*)$/.exec(line);
  if (!m) return null;
  const ticks = m[1] ?? "```";
  const mark = ticks.charAt(0);
  return {
    mark,
    name: m[2] ?? "",
    info: (m[3] ?? "").trim(),
    closing: new RegExp(`^${mark}{${ticks.length},}\\s*$`),
  };
};

const TAB_MARKER = /^::tab[ \t]+(.+?)[ \t]*$/;

const tabsFromMd = (inner: string, blocks: Blocks): BlockId[] => {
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
      closing = fenceOf(line)?.closing ?? null;
    }
    if (!panels.length) panels.push({ label: "", lines: [] });
    panels[panels.length - 1]?.lines.push(line);
  }
  return panels
    .filter((panel) => panel.label || panel.lines.some((line) => line.trim()))
    .map((panel) => {
      const text = panel.lines.join("\n").trim();
      return put(
        blocks,
        makeBlock("tab", panel.label ? { label: panel.label } : {}, text ? parseInto(text, blocks) : []),
      );
    });
};

const calloutFromInfo = (variant: string, info: string): Record<string, unknown> => {
  const at = info.indexOf("{");
  const flags = at >= 0 ? jsonObject(info.slice(at)) : {};
  const title = (at >= 0 ? info.slice(0, at) : info).trim();
  return {
    variant,
    ...(title ? { title: title === '""' ? "" : title } : {}),
    ...(flags.collapsible === true ? { collapsible: true } : {}),
    ...(flags.open === true ? { open: true } : {}),
    ...(flags.inline === "start" || flags.inline === "end" ? { inline: flags.inline } : {}),
  };
};

const fencedBlock = (
  name: string,
  info: string,
  mark: string,
  inner: string,
  blocks: Blocks,
): MarBlock | null => {
  const children = (): BlockId[] => (inner ? parseInto(inner, blocks) : []);
  if (CALLOUT_TYPES.has(name)) return makeBlock("callout", calloutFromInfo(name, info), children());
  if (name === "details" && mark === ":") return makeBlock("toggle", { summary: info }, children());
  if (name === "tabs") return makeBlock(name, jsonObject(info), inner ? tabsFromMd(inner, blocks) : []);
  if (name === "component") {
    const options = info.startsWith("{") ? jsonObject(info) : info ? { component: info } : {};
    return makeBlock(name, options, children());
  }
  const kind = name === "code-group" ? "codeGroup" : name;
  if (!MARKDOWN_FENCED_BLOCKS.has(kind)) return null;
  const options = jsonObject(info);
  if (kind === "actions") return makeBlock(kind, { ...options, items: actionsFromMd(inner) });
  return isTextKind(kind)
    ? makeBlock(kind, options, inner ? inlineFromMd(inner) : [])
    : makeBlock(kind, options, children());
};

const parseInto = (md: string, blocks: Blocks): BlockId[] => {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const root: BlockId[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const fence = fenceOf(line);
    if (fence) {
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !fence.closing.test(lines[i] ?? "")) {
        body.push(lines[i] ?? "");
        i += 1;
      }
      i += 1;
      const block = fencedBlock(fence.name, fence.info, fence.mark, body.join("\n").trim(), blocks);
      if (block) {
        root.push(put(blocks, block));
        continue;
      }
      if (fence.mark === ":") {
        root.push(...parseInto(body.join("\n"), blocks));
        continue;
      }
      const title = jsonObject(fence.info).title;
      root.push(
        put(
          blocks,
          makeBlock(
            "codeBlock",
            { language: fence.name || "plaintext", ...(typeof title === "string" && title ? { title } : {}) },
            [textOp(body.join("\n"))],
          ),
        ),
      );
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      root.push(
        put(
          blocks,
          makeBlock("heading", { level: heading[1]?.length ?? 1 }, inlineFromMd(heading[2] ?? "")),
        ),
      );
      i += 1;
      continue;
    }
    if (/^(---|\*\*\*|___)\s*$/.test(line)) {
      root.push(put(blocks, makeBlock("horizontalRule")));
      i += 1;
      continue;
    }
    const image = /^!\[[^\]]*\]\(([^)]+)\)\s*$/.exec(line);
    if (image) {
      root.push(put(blocks, makeBlock("image", { src: image[1] })));
      i += 1;
      continue;
    }
    const table = /^\|(.+)\|\s*$/.exec(line);
    if (table && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? "")) {
      const rows: BlockId[] = [];
      let header = true;
      while (i < lines.length && /^\|(.+)\|\s*$/.test(lines[i] ?? "")) {
        const cur = lines[i] ?? "";
        if (/^\|[\s:|-]+\|\s*$/.test(cur)) {
          i += 1;
          continue;
        }
        const cells = cur
          .slice(1, cur.lastIndexOf("|"))
          .split(/(?<!\\)\|/)
          .map((c) => c.trim().replace(/\\\|/g, "|"))
          .map((c) => {
            const paragraph = put(blocks, makeBlock("paragraph", {}, inlineFromMd(c)));
            return put(
              blocks,
              makeBlock(header ? "tableHeader" : "tableCell", {}, [paragraph]),
            );
          });
        rows.push(put(blocks, makeBlock("tableRow", {}, cells)));
        header = false;
        i += 1;
      }
      root.push(put(blocks, makeBlock("table", {}, rows)));
      continue;
    }
    const opener = listItemOf(line);
    if (opener) {
      const kind = opener.kind;
      const chunks: { checked: boolean; lines: string[] }[] = [];
      while (i < lines.length) {
        const cur = lines[i] ?? "";
        const entry = listItemOf(cur);
        if (entry) {
          if (entry.kind !== kind) break;
          chunks.push({ checked: entry.checked, lines: [entry.text] });
          i += 1;
          continue;
        }
        if (CONTINUATION.test(cur)) {
          chunks[chunks.length - 1]?.lines.push(cur);
          i += 1;
          continue;
        }
        if (cur.trim()) break;
        let j = i;
        while (j < lines.length && !(lines[j] ?? "").trim()) j += 1;
        const next = lines[j] ?? "";
        const continues =
          j < lines.length && (listItemOf(next)?.kind === kind || CONTINUATION.test(next));
        if (!continues) break;
        chunks[chunks.length - 1]?.lines.push("");
        i += 1;
      }
      const items = chunks.map((chunk) => {
        const rest = chunk.lines.slice(1);
        const indent = rest
          .filter((l) => l.trim())
          .reduce((n, l) => Math.min(n, (/^[ \t]*/.exec(l)?.[0] ?? "").length), Number.MAX_SAFE_INTEGER);
        const body = [
          chunk.lines[0] ?? "",
          ...rest.map((l) => (l.trim() ? l.slice(indent) : "")),
        ].join("\n");
        const children = parseInto(body, blocks);
        if (!children.length) children.push(put(blocks, makeBlock("paragraph", {}, [])));
        return put(
          blocks,
          kind === "taskList"
            ? makeBlock("taskItem", { checked: chunk.checked }, children)
            : makeBlock("listItem", {}, children),
        );
      });
      root.push(put(blocks, makeBlock(kind, {}, items)));
      continue;
    }
    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const q = /^>\s?(.*)$/.exec(lines[i] ?? "");
        if (!q) break;
        quoteLines.push(q[1] ?? "");
        i += 1;
      }
      const callout = /^\[!(\w+)\]\s*$/.exec(quoteLines[0] ?? "");
      if (callout) {
        const variant = (callout[1] ?? "info").toLowerCase();
        const body = quoteLines.slice(1).filter((l) => l.trim());
        const paragraph = put(blocks, makeBlock("paragraph", {}, inlineFromMd(body.join(" "))));
        root.push(put(blocks, makeBlock("callout", { variant }, [paragraph])));
        continue;
      }
      const paragraph = put(blocks, makeBlock("paragraph", {}, inlineFromMd(quoteLines.join(" "))));
      root.push(put(blocks, makeBlock("blockquote", {}, [paragraph])));
      continue;
    }
    if (/^<\/?[a-zA-Z][\w-]*(\s|>|\/)/.test(line)) {
      const htmlLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim() !== "") {
        htmlLines.push(lines[i] ?? "");
        i += 1;
      }
      root.push(put(blocks, makeBlock("html", { html: htmlLines.join("\n") })));
      continue;
    }
    root.push(put(blocks, makeBlock("paragraph", {}, inlineFromMd(line))));
    i += 1;
  }
  return root;
};

const plainYaml = (value: unknown): unknown =>
  value instanceof Map
    ? Object.fromEntries([...value].map(([key, item]) => [String(key), plainYaml(item)]))
    : Array.isArray(value)
      ? value.map(plainYaml)
      : value;

const frontmatterFromMd = (md: string): { frontmatter: FrontmatterEntry[]; body: string } => {
  const lines = md.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n");
  const closing = lines.findIndex((line, i) => i > 0 && (line === "---" || line === "..."));
  if (lines[0] !== "---" || closing < 0) return { frontmatter: [], body: md };
  let parsed: unknown;
  try {
    parsed = load(lines.slice(1, closing).join("\n"), { schema: YAML_LOAD_SCHEMA });
  } catch {
    return { frontmatter: [], body: md };
  }
  if (!(parsed instanceof Map) || parsed.size === 0) return { frontmatter: [], body: md };
  return {
    frontmatter: [...parsed].map(([key, value]) => ({ key: String(key), value: plainYaml(value) })),
    body: lines.slice(closing + 1).join("\n"),
  };
};

export const marDocumentFromMarkdown = (md: string): MarDocument => {
  const blocks: Blocks = {};
  const { frontmatter, body } = frontmatterFromMd(md);
  const root = parseInto(body, blocks);
  return { ...makeDocument(root, blocks), frontmatter };
};

export const marBlocksFromMarkdown = (
  md: string,
  into?: MarBlockKind,
): MarDocument => fitBlocks({ ...marDocumentFromMarkdown(md), frontmatter: [] }, into);
