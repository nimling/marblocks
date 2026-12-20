import type { Delta, MarBlock, MarDocument } from "../model/types";
import { deltaText } from "../model/delta";
import { childIds } from "../model/tree";
import { contentShapeOf, isTextKind } from "../model/schema";
import { specByType } from "../serialize/domSpec";
import { escapeAttr, escapeText, renderAttrs, serializeInline } from "../render/inline";

export { escapeAttr, escapeText, mentionDeclared, renderAttrs, serializeInline } from "../render/inline";

const serializeImage = (block: MarBlock): string => {
  const o = block.options;
  const parts: string[] = [`src="${escapeAttr(String(o.src ?? ""))}"`];
  parts.push(`data-align="${escapeAttr(String(o.align ?? "center"))}"`);
  parts.push(`data-fit="${o.fit === false ? "0" : "1"}"`);
  parts.push(`data-object-fit="${escapeAttr(String(o.objectFit ?? "cover"))}"`);
  const style = o.height ? ` style="height:${Number(o.height)}px"` : "";
  return `<div class="mar-image"><img ${parts.join(" ")}${style}></div>`;
};

const serializeCodeBlock = (block: MarBlock): string => {
  const lang = String(block.options.language ?? "plaintext");
  const text = escapeText(deltaText((block.content as Delta | null) ?? []));
  const lineNumbers = block.options.lineNumbers === false ? ` data-line-numbers="false"` : "";
  const lineWrap = block.options.lineWrap === true ? ` data-line-wrap="true"` : "";
  const title = block.options.title ? ` data-title="${escapeAttr(String(block.options.title))}"` : "";
  return `<pre${lineNumbers}${lineWrap}${title}><code class="language-${escapeAttr(lang)}">${text}</code></pre>`;
};

const serializeComponent = (doc: MarDocument, block: MarBlock): string => {
  const embed = Object.keys(block.options).length
    ? ` data-embed="${escapeAttr(JSON.stringify(block.options))}"`
    : "";
  const inner = childIds(block).map((id) => serializeBlock(doc, id)).join("");
  return `<div data-type="component"${embed}>${inner}</div>`;
};

const serializeTaskItem = (doc: MarDocument, block: MarBlock): string => {
  const checked = block.options.checked === true;
  const label = `<label><input type="checkbox"${checked ? " checked" : ""}><span></span></label>`;
  const body = `<div>${childIds(block).map((id) => serializeBlock(doc, id)).join("")}</div>`;
  return `<li data-checked="${checked ? "true" : "false"}" data-type="taskItem">${label}${body}</li>`;
};

const serializeHtmlBlock = (block: MarBlock): string => {
  const source = block.options.source === true ? ` data-source="true"` : "";
  return `<div data-type="html"${source}>${String(block.options.html ?? "")}</div>`;
};

export const serializeBlock = (doc: MarDocument, id: string): string => {
  const block = doc.blocks[id];
  if (!block) return "";
  if (block.kind === "image") return serializeImage(block);
  if (block.kind === "codeBlock") return serializeCodeBlock(block);
  if (block.kind === "html") return serializeHtmlBlock(block);
  if (block.kind === "taskItem") return serializeTaskItem(doc, block);
  if (block.kind === "component") return serializeComponent(doc, block);

  const spec = specByType.get(block.kind);
  if (!spec) return "";

  const shared =
    (block.edit !== "open" ? ` data-edit-mode="${escapeAttr(block.edit)}"` : "") +
    (block.read !== "document" ? ` data-read-mode="${escapeAttr(block.read)}"` : "") +
    (block.inherits
      ? ""
      : ` data-ff="${escapeAttr(block.fontFamily)}" data-fs="${escapeAttr(block.fontSize)}" data-lh="${escapeAttr(block.lineHeight)}"`);

  if (block.kind === "heading") {
    const level = Number(block.options.level ?? 1);
    const attrs = renderAttrs(block.options, spec.attrs);
    return `<h${level}${attrs}${shared}>${serializeInline((block.content as Delta | null) ?? [])}</h${level}>`;
  }

  if (spec.tag === "hr") return "<hr>";

  const dataType = spec.dataType ? ` data-type="${spec.dataType}"` : "";
  const attrs = renderAttrs(block.options, spec.attrs);
  const shape = contentShapeOf(block);

  if (shape === "none" || (shape === "delta" && !isTextKind(block.kind))) {
    return `<${spec.tag}${dataType}${attrs}${shared}></${spec.tag}>`;
  }

  let inner: string;
  if (shape === "delta") {
    inner = serializeInline((block.content as Delta | null) ?? []);
  } else if (block.kind === "table") {
    inner = `<tbody>${childIds(block).map((childId) => serializeBlock(doc, childId)).join("")}</tbody>`;
  } else {
    inner = childIds(block).map((childId) => serializeBlock(doc, childId)).join("");
  }
  return `<${spec.tag}${dataType}${attrs}${shared}>${inner}</${spec.tag}>`;
};

export const marDocumentToHtml = (doc: MarDocument): string =>
  doc.root.map((id) => serializeBlock(doc, id)).join("");
