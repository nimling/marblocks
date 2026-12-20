import { dump, load } from "js-yaml";
import { YAML_DUMP_SCHEMA, YAML_LOAD_SCHEMA } from "./yaml";
import type {
  BlockId,
  Delta,
  FrontmatterEntry,
  MarBlock,
  MarBlockKind,
  MarBlockForm,
  MarDocument,
  MarkType,
  Marks,
} from "../model/types";
import { deltaText, hasMark, isRefOp, isTextOp, linkOf, sliceDelta, textOp, refOp } from "../model/delta";
import { childIds } from "../model/tree";
import { isTextKind, makeBlock, makeDocument } from "../model/schema";
import { fitBlocks } from "../model/normalize";

type Blocks = Record<BlockId, MarBlock>;

export type MarkdownFence = "colon" | "backtick";

type Fence = MarkdownFence;

interface Out {
  fence: Fence;
  form: (block: MarBlock) => MarBlockForm | undefined;
}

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
      let text = hasMark(op, "code")
        ? op.insert
        : op.insert
            .replace(/\\(?=[!-/:-@\[-`{-~])|[*`]|~~|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\$&")
            .replace(/\[(?=[^\]]*\]\()/g, "\\[");
      if (hasMark(op, "code")) text = "`" + text + "`";
      if (hasMark(op, "bold")) text = `**${text}**`;
      if (hasMark(op, "italic")) text = `*${text}*`;
      if (hasMark(op, "strike")) text = `~~${text}~~`;
      const link = linkOf(op);
      if (link) text = `[${text}](${link.href})`;
      return text;
    })
    .join("");

const childrenMd = (doc: MarDocument, block: MarBlock, depth: number, out: Out): string =>
  childIds(block)
    .map((id) => blockToMd(doc, id, depth, out))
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
  "guarded",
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

const tabsMd = (doc: MarDocument, block: MarBlock, depth: number, out: Out): string =>
  childIds(block)
    .map((tabId) => {
      const tab = doc.blocks[tabId];
      if (!tab) return "";
      const label = option(tab, "label");
      return [label ? `::tab ${label}` : "", childrenMd(doc, tab, depth, out)]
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

const fenceMd = (doc: MarDocument, block: MarBlock, depth: number, out: Out): string => {
  const actions = block.kind === "actions";
  const body = actions
    ? actionsMd(block)
    : isTextKind(block.kind)
      ? inlineToMd(deltaOf(block))
      : childrenMd(doc, block, depth, out);
  const options = actions
    ? Object.fromEntries(Object.entries(block.options).filter(([key]) => key !== "items"))
    : block.options;
  const keys = Object.keys(options);
  return fenceWrap(
    block.kind === "codeGroup" ? "code-group" : block.kind,
    keys.length ? JSON.stringify(options) : "",
    body,
    out.fence,
  );
};

const LINK_SOURCE: Record<string, readonly string[]> = {
  video: ["src"],
  audio: ["src"],
  pdf: ["src"],
  file: ["url"],
  bookmark: ["url"],
  linkPreview: ["url"],
  embed: ["url", "src"],
};

const linkMd = (block: MarBlock): string | null => {
  const key = (LINK_SOURCE[block.kind] ?? []).find((name) => option(block, name));
  if (!key) return null;
  const href = option(block, key);
  return `[${option(block, "name") || option(block, "title") || href}](${href})`;
};

const standardMd = (doc: MarDocument, block: MarBlock, depth: number, out: Out): string => {
  switch (block.kind) {
    case "callout": {
      const variant = option(block, "variant") || "info";
      const inner = childrenMd(doc, block, 0, out);
      return [`> [!${variant.toUpperCase()}]`, ...inner.split("\n").map((l) => `> ${l}`)].join("\n");
    }
    case "toggle":
      return `<details>\n<summary>${option(block, "summary")}</summary>\n\n${childrenMd(doc, block, 0, out)}\n\n</details>`;
    case "break":
      return "";
    default: {
      if (!MARKDOWN_FENCED_BLOCKS.has(block.kind)) return naturalMd(doc, block.id, depth, out);
      const link = linkMd(block);
      if (link) return link;
      return isTextKind(block.kind) ? inlineToMd(deltaOf(block)) : childrenMd(doc, block, depth, out);
    }
  }
};

const customMd = (doc: MarDocument, block: MarBlock, depth: number, out: Out): string =>
  block.kind === "callout"
    ? fenceWrap(option(block, "variant") || "info", calloutInfo(block), childrenMd(doc, block, depth, out), out.fence)
    : naturalMd(doc, block.id, depth, out);

const codeMd = (doc: MarDocument, block: MarBlock, depth: number, out: Out): string => {
  const source = customMd(doc, block, depth, out);
  const ticks = fenceRun(source.match(/^[ \t]*`+/gm), "`");
  return `${ticks}\n${source}\n${ticks}`;
};

const blockToMd = (doc: MarDocument, id: BlockId, depth: number, out: Out): string => {
  const block = doc.blocks[id];
  if (!block) return "";
  switch (out.form(block)) {
    case "standard":
      return standardMd(doc, block, depth, out);
    case "custom":
      return customMd(doc, block, depth, out);
    case "code":
      return codeMd(doc, block, depth, out);
    default:
      return naturalMd(doc, id, depth, out);
  }
};

const naturalMd = (doc: MarDocument, id: BlockId, depth: number, out: Out): string => {
  const block = doc.blocks[id];
  if (!block) return "";
  const pad = "  ".repeat(depth);
  switch (block.kind) {
    case "paragraph":
      return pad + inlineToMd(deltaOf(block));
    case "heading":
      return `${"#".repeat(Number(block.options.level) || 1)} ${inlineToMd(deltaOf(block))}${option(block, "anchor") ? ` {#${option(block, "anchor")}}` : ""}`;
    case "blockquote":
      return childIds(block)
        .map((childId) => blockToMd(doc, childId, 0, out))
        .join("\n\n")
        .split("\n")
        .map((l) => (l ? `> ${l}` : ">"))
        .join("\n");
    case "bulletList":
    case "orderedList":
    case "taskList":
      return childIds(block)
        .map((itemId, i) => {
          const item = doc.blocks[itemId];
          if (item?.kind === "guarded") return `\n${blockToMd(doc, itemId, 0, out)}\n`;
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
                .map((childId) => blockToMd(doc, childId, 0, out))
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
            const rules = (row ? childIds(row) : []).map((cellId) => {
              const align = String(doc.blocks[cellId]?.options.align ?? "");
              return align === "center" ? ":-:" : align === "right" ? "--:" : align === "left" ? ":--" : "---";
            });
            const sep = `| ${rules.join(" | ")} |`;
            return `${line}\n${sep}`;
          }
          return line;
        })
        .join("\n");
    case "image":
      return `![${option(block, "alt")}](${option(block, "src")}${option(block, "title") ? ` "${option(block, "title")}"` : ""})`;
    case "html":
      return option(block, "html");
    case "callout": {
      const variant = option(block, "variant") || "info";
      if (out.fence === "colon" || block.options.title != null || block.options.collapsible === true || option(block, "inline")) {
        return fenceWrap(variant, calloutInfo(block), childrenMd(doc, block, depth, out), out.fence);
      }
      const inner = childrenMd(doc, block, 0, out);
      return [`> [!${variant.toUpperCase()}]`, ...inner.split("\n").map((l) => `> ${l}`)].join("\n");
    }
    case "toggle":
      return out.fence === "colon"
        ? fenceWrap("details", option(block, "summary"), childrenMd(doc, block, depth, out), out.fence)
        : fenceMd(doc, block, depth, out);
    case "tabs":
      return fenceWrap(
        "tabs",
        Object.keys(block.options).length ? JSON.stringify(block.options) : "",
        tabsMd(doc, block, depth, out),
        out.fence,
      );
    case "component":
      return fenceWrap("component", componentInfo(block), childrenMd(doc, block, depth, out), out.fence);
    default:
      return MARKDOWN_FENCED_BLOCKS.has(block.kind)
        ? fenceMd(doc, block, depth, out)
        : childrenMd(doc, block, depth, out);
  }
};

export const marBlockRangeToMarkdown = (
  block: MarBlock,
  from: number,
  to: number,
): string => inlineToMd(sliceDelta(deltaOf(block), from, to));

export interface MarkdownWriteOptions {
  /** The fence of the custom blocks, colon by default. */
  fence?: MarkdownFence;
  /** Whether the front matter is written. Left out, the document's `options.export.frontmatter`, else written. */
  frontmatter?: boolean;
  /** The form each block kind is written in. Left out, the document's `options.export.blocks`, else the form the kind has by itself. */
  blocks?: Partial<Record<MarBlockKind, MarBlockForm>>;
  /** The form of single blocks by id, taking the place of the form of their kind. */
  blockIds?: Record<BlockId, MarBlockForm>;
}

const writer = (doc: MarDocument, options: MarkdownWriteOptions): Out => {
  const kinds = { ...doc.options?.export?.blocks, ...options.blocks };
  return {
    fence: options.fence ?? "colon",
    form: (block) => options.blockIds?.[block.id] ?? kinds[block.kind],
  };
};

export const marBlockToMarkdown = (
  block: MarBlock,
  doc: MarDocument,
  options: Omit<MarkdownWriteOptions, "frontmatter"> = {},
): string => blockToMd(doc, block.id, 0, writer(doc, options));

const frontmatterToMd = (entries: FrontmatterEntry[]): string =>
  entries.length
    ? `---\n${dump(new Map(entries.map(({ key, value }) => [key, value])), {
        indent: 2,
        schema: YAML_DUMP_SCHEMA,
      })}---`
    : "";

export const marDocumentToMarkdown = (doc: MarDocument, options: MarkdownWriteOptions = {}): string => {
  const out = writer(doc, options);
  const withFrontmatter = options.frontmatter ?? doc.options?.export?.frontmatter ?? true;
  return [withFrontmatter ? frontmatterToMd(doc.frontmatter ?? []) : "", ...doc.root.map((id) => blockToMd(doc, id, 0, out))]
    .filter((s) => s !== "")
    .join("\n\n");
};

export interface MarkdownReadOptions {
  emojis?: Record<string, string>;
}

interface ReadContext {
  refs: Map<string, { href: string; title: string }>;
  emojis: Record<string, string>;
}

const PUNCTUATION = /[!-/:-@[-`{-~]/;

const isSpace = (c: string | undefined): boolean => c === undefined || /\s/.test(c);

const isWord = (c: string | undefined): boolean => c !== undefined && /[\p{L}\p{N}]/u.test(c);

const refKey = (label: string): string => label.trim().replace(/\s+/g, " ").toLowerCase();

const codeSpanEnd = (text: string, from: number, length: number): number => {
  let j = from;
  while (j < text.length) {
    if (text[j] !== "`") {
      j += 1;
      continue;
    }
    let run = 0;
    while (text[j + run] === "`") run += 1;
    if (run === length) return j;
    j += run;
  }
  return -1;
};

const skipInline = (text: string, j: number): number => {
  if (text[j] === "\\") return j + 2;
  if (text[j] === "`") {
    let run = 0;
    while (text[j + run] === "`") run += 1;
    const end = codeSpanEnd(text, j + run, run);
    return end < 0 ? j + run : end + run;
  }
  return j;
};

const emphasisEnd = (text: string, from: number, mark: string, length: number): number => {
  let j = from;
  while (j < text.length) {
    const skipped = skipInline(text, j);
    if (skipped !== j) {
      j = skipped;
      continue;
    }
    if (text[j] !== mark) {
      j += 1;
      continue;
    }
    let run = 0;
    while (text[j + run] === mark) run += 1;
    const closes = !isSpace(text[j - 1]) && (mark !== "_" || !isWord(text[j + run]));
    if (closes && run >= length && j > from) return j + (run - length);
    j += run;
  }
  return -1;
};

const bracketEnd = (text: string, from: number, open: string, close: string): number => {
  let depth = 0;
  let j = from;
  while (j < text.length) {
    const skipped = skipInline(text, j);
    if (skipped !== j) {
      j = skipped;
      continue;
    }
    if (text[j] === open) depth += 1;
    else if (text[j] === close) {
      depth -= 1;
      if (depth === 0) return j;
    }
    j += 1;
  }
  return -1;
};

const linkAt = (
  text: string,
  at: number,
  ctx: ReadContext,
): { label: string; href: string; title: string; end: number } | null => {
  const close = bracketEnd(text, at, "[", "]");
  if (close < 0) return null;
  const label = text.slice(at + 1, close);
  if (label.startsWith("^")) return null;
  if (text[close + 1] === "(") {
    const end = bracketEnd(text, close + 1, "(", ")");
    if (end < 0) return null;
    const inner = text.slice(close + 2, end).trim();
    const titled = /^(.*?)\s+(?:"([^"]*)"|'([^']*)')$/.exec(inner);
    const target = (titled ? titled[1] ?? "" : inner).trim();
    return {
      label,
      href: /^<.*>$/.test(target) ? target.slice(1, -1) : target,
      title: titled ? titled[2] ?? titled[3] ?? "" : "",
      end: end + 1,
    };
  }
  if (text[close + 1] === "[") {
    const refClose = text.indexOf("]", close + 2);
    if (refClose < 0) return null;
    const ref = ctx.refs.get(refKey(text.slice(close + 2, refClose) || label));
    return ref ? { label, ...ref, end: refClose + 1 } : null;
  }
  const ref = ctx.refs.get(refKey(label));
  return ref ? { label, ...ref, end: close + 1 } : null;
};

const HTML_MARKS: Record<string, MarkType> = {
  strong: "bold",
  b: "bold",
  em: "italic",
  i: "italic",
  s: "strike",
  del: "strike",
  strike: "strike",
  code: "code",
};

const inlineFromMd = (text: string, ctx: ReadContext, marks: Marks = {}): Delta => {
  const out: Delta = [];
  let buffer = "";
  const flush = (): void => {
    if (buffer) out.push(textOp(buffer, marks));
    buffer = "";
  };
  const push = (ops: Delta): void => {
    flush();
    out.push(...ops);
  };
  let i = 0;
  while (i < text.length) {
    const c = text[i] as string;
    const rest = text.slice(i);
    if (c === "\\") {
      const next = text[i + 1];
      if (next === "\n") {
        push([refOp("break")]);
        i += 2;
        while (text[i] === " ") i += 1;
        continue;
      }
      if (next !== undefined && PUNCTUATION.test(next)) {
        buffer += next;
        i += 2;
        continue;
      }
      buffer += c;
      i += 1;
      continue;
    }
    if (c === "\n") {
      const hard = / {2,}$/.test(buffer);
      buffer = buffer.replace(/ +$/, "");
      if (hard) push([refOp("break")]);
      else buffer += " ";
      i += 1;
      while (text[i] === " ") i += 1;
      continue;
    }
    if (c === "`") {
      let run = 0;
      while (text[i + run] === "`") run += 1;
      const end = codeSpanEnd(text, i + run, run);
      if (end >= 0) {
        let code = text.slice(i + run, end).replace(/\n/g, " ");
        if (code.length > 2 && code.startsWith(" ") && code.endsWith(" ") && code.trim()) code = code.slice(1, -1);
        push([textOp(code, { ...marks, code: true })]);
        i = end + run;
        continue;
      }
      buffer += "`".repeat(run);
      i += run;
      continue;
    }
    if (c === "!" && text[i + 1] === "[") {
      const link = linkAt(text, i + 1, ctx);
      if (link) {
        push([refOp("image", { src: link.href, alt: link.label, href: "" })]);
        i = link.end;
        continue;
      }
    }
    if (c === "[") {
      const link = linkAt(text, i, ctx);
      if (link) {
        const image = link.label.startsWith("![") ? linkAt(link.label, 1, ctx) : null;
        if (image && image.end === link.label.length) {
          push([refOp("image", { src: image.href, alt: image.label, href: link.href })]);
        } else if (link.label.startsWith("@")) {
          push([
            refOp("mention", {
              id: "",
              label: link.label.slice(1),
              href: link.href,
              ...(link.title ? { type: link.title } : {}),
            }),
          ]);
        } else {
          push(inlineFromMd(link.label, ctx, { ...marks, link: { href: link.href } }));
        }
        i = link.end;
        continue;
      }
    }
    if (c === "<") {
      const auto = /^<([a-zA-Z][a-zA-Z0-9+.-]{1,31}:[^\s<>]*)>/.exec(rest);
      if (auto) {
        push([textOp(auto[1] ?? "", { ...marks, link: { href: auto[1] ?? "" } })]);
        i += auto[0].length;
        continue;
      }
      const mail = /^<([^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)>/.exec(rest);
      if (mail) {
        push([textOp(mail[1] ?? "", { ...marks, link: { href: `mailto:${mail[1] ?? ""}` } })]);
        i += mail[0].length;
        continue;
      }
      const br = /^<br\s*\/?>/i.exec(rest);
      if (br) {
        push([refOp("break")]);
        i += br[0].length;
        continue;
      }
      const open = /^<(strong|b|em|i|s|del|strike|code|a)(\s[^<>]*)?>/i.exec(rest);
      if (open) {
        const tag = (open[1] ?? "").toLowerCase();
        const end = rest.toLowerCase().indexOf(`</${tag}>`, open[0].length);
        if (end >= 0) {
          const inner = rest.slice(open[0].length, end);
          if (tag === "a") {
            const href = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(open[2] ?? "");
            push(inlineFromMd(inner, ctx, { ...marks, link: { href: href?.[1] ?? href?.[2] ?? href?.[3] ?? "" } }));
          } else if (tag === "code") {
            push([textOp(inner, { ...marks, code: true })]);
          } else {
            push(inlineFromMd(inner, ctx, { ...marks, [HTML_MARKS[tag] as "bold" | "italic" | "strike"]: true }));
          }
          i += end + tag.length + 3;
          continue;
        }
      }
    }
    if (c === "*" || c === "_") {
      let run = 0;
      while (text[i + run] === c) run += 1;
      const opens = !isSpace(text[i + run]) && (c !== "_" || !isWord(text[i - 1]));
      if (opens && run <= 3) {
        const end = emphasisEnd(text, i + run, c, run);
        if (end >= 0) {
          push(
            inlineFromMd(text.slice(i + run, end), ctx, {
              ...marks,
              ...(run !== 1 ? { bold: true as const } : {}),
              ...(run !== 2 ? { italic: true as const } : {}),
            }),
          );
          i = end + run;
          continue;
        }
      }
      buffer += c.repeat(run);
      i += run;
      continue;
    }
    if (c === "~" && text[i + 1] === "~") {
      const end = text.indexOf("~~", i + 2);
      if (end > i + 2) {
        push(inlineFromMd(text.slice(i + 2, end), ctx, { ...marks, strike: true }));
        i = end + 2;
        continue;
      }
    }
    if ((c === "h" || c === "w") && !marks.link && !isWord(text[i - 1])) {
      const found = /^(https?:\/\/|www\.)[^\s<]+/.exec(rest);
      if (found) {
        let url = found[0];
        while (/[?!.,:*_~;'")\]]$/.test(url)) {
          if (url.endsWith(")") && url.split("(").length >= url.split(")").length) break;
          url = url.slice(0, -1);
        }
        if (url.length > (found[1] ?? "").length) {
          push([textOp(url, { ...marks, link: { href: url.startsWith("www.") ? `http://${url}` : url } })]);
          i += url.length;
          continue;
        }
      }
    }
    if (c === ":") {
      const emoji = /^:([a-zA-Z0-9_+-]+):/.exec(rest);
      const value = emoji ? ctx.emojis[emoji[1] ?? ""] : undefined;
      if (emoji && value) {
        if (/^(?:https?:)?\/\//.test(value)) push([refOp("image", { src: value, alt: emoji[1] ?? "", href: "" })]);
        else buffer += value;
        i += emoji[0].length;
        continue;
      }
    }
    buffer += c;
    i += 1;
  }
  flush();
  return out;
};

const LIST_ITEM = /^(?:([-*+])|(\d+)[.)])[ \t]+(.*)$/;
const TASK_TEXT = /^\[([ xX])\][ \t]+(.*)$/;
const CONTINUATION = /^(?: {2,}|\t)/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const HEADING = /^(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const SETEXT = /^ {0,3}(=+|-+)[ \t]*$/;
const INDENTED = /^(?: {4}|\t)/;
const HTML_BLOCK = /^<\/?(?!(?:strong|b|em|i|s|del|strike|code|a|br)[\s>/])[a-zA-Z][\w-]*(\s|>|\/)/i;
const TABLE_ROW = /^\|(.+)\|\s*$/;
const TABLE_RULE = /^\|[\s:|-]+\|\s*$/;

const listItemOf = (
  line: string,
): { kind: MarBlockKind; checked: boolean; text: string; first: boolean } | null => {
  if (RULE.test(line)) return null;
  const m = LIST_ITEM.exec(line);
  if (!m) return null;
  const text = m[3] ?? "";
  if (m[2] != null) return { kind: "orderedList", checked: false, text, first: Number(m[2]) === 1 };
  const task = TASK_TEXT.exec(text);
  if (task) return { kind: "taskList", checked: task[1] !== " ", text: task[2] ?? "", first: true };
  return { kind: "bulletList", checked: false, text, first: true };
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
    /^(~{3,})[ \t]*([^\s~]*)[ \t]*(.*)$/.exec(line) ??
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

const tabsFromMd = (inner: string, blocks: Blocks, ctx: ReadContext): BlockId[] => {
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
        makeBlock("tab", panel.label ? { label: panel.label } : {}, text ? parseInto(text, blocks, ctx) : []),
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
  ctx: ReadContext,
): MarBlock | null => {
  const children = (): BlockId[] => (inner ? parseInto(inner, blocks, ctx) : []);
  if (CALLOUT_TYPES.has(name)) return makeBlock("callout", calloutFromInfo(name, info), children());
  if (name === "details" && mark === ":") return makeBlock("toggle", { summary: info }, children());
  if (name === "tabs") return makeBlock(name, jsonObject(info), inner ? tabsFromMd(inner, blocks, ctx) : []);
  if (name === "component") {
    const options = info.startsWith("{") ? jsonObject(info) : info ? { component: info } : {};
    return makeBlock(name, options, children());
  }
  const kind = name === "code-group" ? "codeGroup" : name;
  if (!MARKDOWN_FENCED_BLOCKS.has(kind)) return null;
  const options = jsonObject(info);
  if (kind === "actions") return makeBlock(kind, { ...options, items: actionsFromMd(inner) });
  return isTextKind(kind)
    ? makeBlock(kind, options, inner ? inlineFromMd(inner, ctx) : [])
    : makeBlock(kind, options, children());
};

const ANCHOR = /^(.*?)[ \t]*\{#([\w:.-]+)\}$/;

const headingFromMd = (level: number, text: string, ctx: ReadContext): MarBlock => {
  const anchored = ANCHOR.exec(text);
  return makeBlock(
    "heading",
    { level, ...(anchored ? { anchor: anchored[2] } : {}) },
    inlineFromMd(anchored ? anchored[1] ?? "" : text, ctx),
  );
};

const startsBlock = (lines: string[], i: number): boolean => {
  const line = lines[i] ?? "";
  if (!line.trim()) return true;
  if (fenceOf(line) || HEADING.test(line) || RULE.test(line) || /^>/.test(line) || HTML_BLOCK.test(line)) return true;
  if (listItemOf(line)?.first) return true;
  return TABLE_ROW.test(line) && TABLE_RULE.test(lines[i + 1] ?? "");
};

const parseInto = (md: string, blocks: Blocks, ctx: ReadContext): BlockId[] => {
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
      const block = fencedBlock(fence.name, fence.info, fence.mark, body.join("\n").trim(), blocks, ctx);
      if (block) {
        root.push(put(blocks, block));
        continue;
      }
      if (fence.mark === ":") {
        root.push(...parseInto(body.join("\n"), blocks, ctx));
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
    if (INDENTED.test(line)) {
      const body: string[] = [];
      while (i < lines.length) {
        const cur = lines[i] ?? "";
        if (INDENTED.test(cur)) body.push(cur.replace(INDENTED, ""));
        else if (!cur.trim() && INDENTED.test(lines.slice(i + 1).find((l) => l.trim()) ?? "")) body.push("");
        else break;
        i += 1;
      }
      root.push(put(blocks, makeBlock("codeBlock", { language: "plaintext" }, [textOp(body.join("\n"))])));
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      root.push(
        put(
          blocks,
          headingFromMd(heading[1]?.length ?? 1, heading[2] ?? "", ctx),
        ),
      );
      i += 1;
      continue;
    }
    if (RULE.test(line)) {
      root.push(put(blocks, makeBlock("horizontalRule")));
      i += 1;
      continue;
    }
    const image = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+(?:"([^"]*)"|'([^']*)'))?\)\s*$/.exec(line);
    if (image) {
      const title = image[3] ?? image[4] ?? "";
      root.push(
        put(
          blocks,
          makeBlock("image", {
            src: image[2],
            ...(image[1] ? { alt: image[1] } : {}),
            ...(title ? { title } : {}),
          }),
        ),
      );
      i += 1;
      continue;
    }
    if (TABLE_ROW.test(line) && TABLE_RULE.test(lines[i + 1] ?? "")) {
      const rows: BlockId[] = [];
      const rule = lines[i + 1] ?? "";
      const aligns = rule
        .slice(1, rule.lastIndexOf("|"))
        .split("|")
        .map((c) => c.trim())
        .map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : ""));
      let header = true;
      while (i < lines.length && TABLE_ROW.test(lines[i] ?? "")) {
        const cur = lines[i] ?? "";
        if (TABLE_RULE.test(cur)) {
          i += 1;
          continue;
        }
        const cells = cur
          .slice(1, cur.lastIndexOf("|"))
          .split(/(?<!\\)\|/)
          .map((c) => c.trim().replace(/\\\|/g, "|"))
          .map((c, column) => {
            const paragraph = put(blocks, makeBlock("paragraph", {}, inlineFromMd(c, ctx)));
            const align = aligns[column];
            return put(
              blocks,
              makeBlock(header ? "tableHeader" : "tableCell", align ? { align } : {}, [paragraph]),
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
        const children = parseInto(body, blocks, ctx);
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
    if (/^>/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const q = /^>\s?(.*)$/.exec(lines[i] ?? "");
        if (!q) break;
        quoteLines.push(q[1] ?? "");
        i += 1;
      }
      const callout = /^\[!(\w+)\]\s*$/.exec(quoteLines[0] ?? "");
      const children = parseInto(quoteLines.slice(callout ? 1 : 0).join("\n"), blocks, ctx);
      if (!children.length) children.push(put(blocks, makeBlock("paragraph", {}, [])));
      root.push(
        put(
          blocks,
          callout
            ? makeBlock("callout", { variant: (callout[1] ?? "info").toLowerCase() }, children)
            : makeBlock("blockquote", {}, children),
        ),
      );
      continue;
    }
    if (HTML_BLOCK.test(line)) {
      const htmlLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim() !== "") {
        htmlLines.push(lines[i] ?? "");
        i += 1;
      }
      root.push(put(blocks, makeBlock("html", { html: htmlLines.join("\n") })));
      continue;
    }
    const text: string[] = [line.trimStart()];
    i += 1;
    let level = 0;
    while (i < lines.length) {
      const cur = lines[i] ?? "";
      const underline = SETEXT.exec(cur);
      if (underline) {
        level = (underline[1] ?? "").startsWith("=") ? 1 : 2;
        i += 1;
        break;
      }
      if (startsBlock(lines, i)) break;
      text.push(cur.trimStart());
      i += 1;
    }
    const joined = text.join("\n").replace(/[ \t]+$/, "");
    root.push(
      put(blocks, level ? headingFromMd(level, joined, ctx) : makeBlock("paragraph", {}, inlineFromMd(joined, ctx))),
    );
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
  const fence = (line: string | undefined, end: boolean): boolean => {
    const text = (line ?? "").trimEnd();
    return text === "---" || (end && text === "...");
  };
  const closing = lines.findIndex((line, i) => i > 0 && fence(line, true));
  if (!fence(lines[0], false) || closing < 0) return { frontmatter: [], body: md };
  const rest = lines.slice(closing + 1).join("\n");
  let parsed: unknown;
  try {
    parsed = load(lines.slice(1, closing).join("\n"), { schema: YAML_LOAD_SCHEMA });
  } catch {
    return { frontmatter: [], body: md };
  }
  if (!(parsed instanceof Map) || parsed.size === 0) return { frontmatter: [], body: md };
  return {
    frontmatter: [...parsed].map(([key, value]) => ({ key: String(key), value: plainYaml(value) })),
    body: rest,
  };
};

const REF_DEFINITION = /^ {0,3}\[([^\]^][^\]]*)\]:[ \t]*(\S+)(?:[ \t]+(?:"([^"]*)"|'([^']*)'))?[ \t]*$/;

const readContext = (md: string, options: MarkdownReadOptions): { body: string; ctx: ReadContext } => {
  const refs: ReadContext["refs"] = new Map();
  const kept: string[] = [];
  let closing: RegExp | null = null;
  for (const line of md.replace(/\r\n/g, "\n").split("\n")) {
    if (closing) {
      if (closing.test(line)) closing = null;
      kept.push(line);
      continue;
    }
    closing = fenceOf(line)?.closing ?? null;
    const definition = closing ? null : REF_DEFINITION.exec(line);
    if (!definition) {
      kept.push(line);
      continue;
    }
    const key = refKey(definition[1] ?? "");
    if (!refs.has(key)) {
      const target = definition[2] ?? "";
      refs.set(key, {
        href: /^<.*>$/.test(target) ? target.slice(1, -1) : target,
        title: definition[3] ?? definition[4] ?? "",
      });
    }
  }
  return { body: kept.join("\n"), ctx: { refs, emojis: options.emojis ?? {} } };
};

export const marDocumentFromMarkdown = (md: string, options: MarkdownReadOptions = {}): MarDocument => {
  const blocks: Blocks = {};
  const { frontmatter, body } = frontmatterFromMd(md);
  const read = readContext(body, options);
  const root = parseInto(read.body, blocks, read.ctx);
  return { ...makeDocument(root, blocks), frontmatter };
};

export const marBlocksFromMarkdown = (
  md: string,
  into?: MarBlockKind,
  options: MarkdownReadOptions = {},
): MarDocument => fitBlocks({ ...marDocumentFromMarkdown(md, options), frontmatter: [] }, into);
