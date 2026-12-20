import type { Delta, MarkType } from "../model/types";
import { isRefOp, isTextOp, linkOf, markNames } from "../model/delta";
import { mentionAttrs, type AttrSpec } from "../serialize/domSpec";

export const escapeText = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export const escapeAttr = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

const markOrder: MarkType[] = ["link", "bold", "italic", "strike", "code"];

const markTag = (
  type: MarkType,
  href: string,
  target?: string,
  rel?: string,
): { open: string; close: string } => {
  switch (type) {
    case "bold":
      return { open: "<strong>", close: "</strong>" };
    case "italic":
      return { open: "<em>", close: "</em>" };
    case "code":
      return { open: "<code>", close: "</code>" };
    case "strike":
      return { open: "<s>", close: "</s>" };
    case "link":
      return {
        open: `<a href="${escapeAttr(href)}"${target ? ` target="${escapeAttr(target)}"` : ""}${rel ? ` rel="${escapeAttr(rel)}"` : ""}>`,
        close: "</a>",
      };
  }
};

export const renderAttrs = (
  options: Record<string, unknown>,
  specs: AttrSpec[],
): string => {
  const out: string[] = [];
  for (const spec of specs) {
    const rendered = spec.render(options[spec.name]);
    if (!rendered) continue;
    for (const [key, value] of Object.entries(rendered)) {
      out.push(` ${key}="${escapeAttr(value)}"`);
    }
  }
  return out.join("");
};

export const mentionDeclared = (type: unknown, declared?: string[]): boolean =>
  !declared?.length || (typeof type === "string" && declared.includes(type));

export const serializeInline = (
  content: Delta,
  display = false,
  mentionTypes?: string[],
): string => {
  let html = "";
  for (const op of content) {
    if (isRefOp(op)) {
      const values = op.attrs ?? {};
      if (op.insert.ref === "break") {
        html += "<br>";
        continue;
      }
      if (op.insert.ref === "image") {
        const src = escapeAttr(String(values.src ?? ""));
        const alt = escapeAttr(String(values.alt ?? ""));
        const href = values.href ? String(values.href) : "";
        const hrefAttr = href ? ` data-href="${escapeAttr(href)}"` : "";
        const img = `<img data-type="inline-image" class="mar-be-inline-image" src="${src}" alt="${alt}"${hrefAttr}>`;
        html += display && href ? `<a href="${escapeAttr(href)}" target="_blank" rel="noopener">${img}</a>` : img;
        continue;
      }
      const attrs = renderAttrs(values, mentionAttrs);
      if (display) {
        const label = escapeText(String(values.label ?? ""));
        const linkClass =
          values.href && mentionDeclared(values.type, mentionTypes)
            ? " mar-be-mention-link"
            : "";
        html += `<span data-type="mention" class="mar-be-mention${linkClass}" contenteditable="false"${attrs}><span class="mar-be-mention-icon"></span><span class="mar-be-mention-label">${label}</span></span>`;
      } else {
        html += `<span data-type="mention"${attrs}></span>`;
      }
      continue;
    }
    if (!isTextOp(op)) continue;
    const names = markNames(op);
    const link = linkOf(op);
    let open = "";
    let close = "";
    for (const type of markOrder) {
      if (!names.includes(type)) continue;
      const tag = markTag(type, link?.href ?? "", link?.target, link?.rel);
      open += tag.open;
      close = tag.close + close;
    }
    const text =
      display && op === content[content.length - 1]
        ? op.insert.replace(/ +$/, (m) => " ".repeat(m.length))
        : op.insert;
    html += open + escapeText(text) + close;
  }
  return html;
};

