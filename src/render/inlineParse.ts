import type { Delta, Marks } from "../model/types";
import { textOp, refOp } from "../model/delta";
import { mentionAttrs, type AttrSpec } from "../serialize/domSpec";

const markFromEl = (el: HTMLElement): Marks | null => {
  const tag = el.tagName.toLowerCase();
  if (tag === "strong" || tag === "b") return { bold: true };
  if (tag === "em" || tag === "i") return { italic: true };
  if (tag === "code") return { code: true };
  if (tag === "s" || tag === "del" || tag === "strike") return { strike: true };
  if (tag === "a") {
    return {
      link: {
        href: el.getAttribute("href") ?? "",
        target: el.getAttribute("target") ?? undefined,
        rel: el.getAttribute("rel") ?? undefined,
      },
    };
  }
  return null;
};

export const readAttrs = (el: HTMLElement, specs: AttrSpec[]): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const spec of specs) out[spec.name] = spec.parse(el);
  return out;
};

export const parseInlineNode = (node: ChildNode, marks: Marks, out: Delta): void => {
  if (node.nodeType === 3) {
    const text = (node.textContent ?? "").replace(/ /g, " ");
    if (text) out.push(textOp(text, marks));
    return;
  }
  if (node.nodeType !== 1) return;
  const el = node as HTMLElement;
  if (el.tagName.toLowerCase() === "br") {
    if (!el.hasAttribute("data-filler")) out.push(refOp("break"));
    return;
  }
  if (el.tagName.toLowerCase() === "span" && el.getAttribute("data-type") === "mention") {
    out.push(refOp("mention", readAttrs(el, mentionAttrs)));
    return;
  }
  if (el.tagName.toLowerCase() === "img" && el.getAttribute("data-type") === "inline-image") {
    out.push(
      refOp("image", {
        src: el.getAttribute("src") ?? "",
        alt: el.getAttribute("alt") ?? "",
        href: el.getAttribute("data-href") ?? "",
      }),
    );
    return;
  }
  const mark = markFromEl(el);
  parseInline(el, mark ? { ...marks, ...mark } : marks, out);
};

const parseInline = (parent: HTMLElement, marks: Marks, out: Delta): void => {
  parent.childNodes.forEach((node) => parseInlineNode(node, marks, out));
};

export const inlineOf = (el: HTMLElement): Delta => {
  const out: Delta = [];
  parseInline(el, {}, out);
  return out;
};
