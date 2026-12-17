import type { BlockId } from "../model/types";

export const GUTTER_REACH = 32;
const DIVIDER_REACH = 6;

const NESTED_DOC = "[data-nested-doc]";

export const blockIdOf = (el: Element | null): BlockId | null => {
  const block = (el?.closest(NESTED_DOC) ?? el)?.closest("[data-block-id]") as HTMLElement | null;
  return block?.getAttribute("data-block-id") ?? null;
};

export const blockEl = (root: HTMLElement, id: BlockId): HTMLElement | null =>
  root.querySelector<HTMLElement>(`[data-block-id="${id}"]`);

export const blockRect = (el: Element): DOMRect => {
  const rect = el.getBoundingClientRect();
  if (rect.width || rect.height || getComputedStyle(el).display !== "contents") return rect;
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
};

const ancestorBlockDepth = (el: HTMLElement, root: HTMLElement): number => {
  let depth = 0;
  let node = el.parentElement;
  while (node && node !== root) {
    if (node.hasAttribute("data-block-id")) depth += 1;
    node = node.parentElement;
  }
  return depth;
};

const dividerIdAt = (root: HTMLElement, x: number, y: number): BlockId | null => {
  for (const el of Array.from(root.querySelectorAll<HTMLElement>("hr[data-block-id]"))) {
    if (el.closest(NESTED_DOC)) continue;
    const r = el.getBoundingClientRect();
    if (x > r.right + 1 || x < r.left - GUTTER_REACH) continue;
    const cs = getComputedStyle(el);
    const above = Math.max(DIVIDER_REACH, (parseFloat(cs.marginTop) || 0) / 2);
    const below = Math.max(DIVIDER_REACH, (parseFloat(cs.marginBottom) || 0) / 2);
    if (y >= r.top - above && y <= r.bottom + below) return el.getAttribute("data-block-id");
  }
  return null;
};

export const deepestBlockIdAt = (
  root: HTMLElement,
  x: number,
  y: number,
): BlockId | null => {
  const divider = dividerIdAt(root, x, y);
  if (divider) return divider;

  const hit = document.elementFromPoint(x, y);
  if (hit && root.contains(hit)) {
    const id = blockIdOf(hit);
    if (id) return id;
  }

  const blocks = Array.from(
    root.querySelectorAll<HTMLElement>("[data-block-id]"),
  );
  let best: HTMLElement | null = null;
  let bestDepth = -1;
  let nearest: HTMLElement | null = null;
  let nearestDist = Infinity;

  for (const el of blocks) {
    if (el.closest(NESTED_DOC)) continue;
    const r = blockRect(el);
    if (x > r.right + 1) continue;
    if (x < r.left - GUTTER_REACH) continue;
    const dist = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = el;
    }
    if (y >= r.top && y <= r.bottom) {
      const depth = ancestorBlockDepth(el, root);
      if (depth > bestDepth) {
        bestDepth = depth;
        best = el;
      }
    }
  }
  return (best ?? nearest)?.getAttribute("data-block-id") ?? null;
};

export const rectInRoot = (
  el: HTMLElement,
  root: HTMLElement,
): { top: number; left: number; width: number; height: number } => {
  const r = blockRect(el);
  const rootRect = root.getBoundingClientRect();
  return {
    top: r.top - rootRect.top,
    left: r.left - rootRect.left,
    width: r.width,
    height: r.height,
  };
};

export const overlayAnchor = (
  within: HTMLElement,
  id: string,
  rect: { left: number; top: number; width: number; height: number },
): HTMLElement => {
  const frame = within.closest<HTMLElement>(".mar-block-editor") ?? within;
  let el = Array.from(frame.children).find(
    (child) => child.getAttribute("data-overlay-anchor") === id,
  ) as HTMLElement | undefined;
  if (!el) {
    el = document.createElement("div");
    el.className = "mar-block-overlay-anchor";
    el.setAttribute("data-overlay-anchor", id);
    el.setAttribute("contenteditable", "false");
    frame.appendChild(el);
  }
  const box = frame.getBoundingClientRect();
  el.style.top = `${rect.top - box.top + frame.scrollTop - frame.clientTop}px`;
  el.style.left = `${rect.left - box.left + frame.scrollLeft - frame.clientLeft}px`;
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
  return el;
};

export const isHorizontalContainer = (el: HTMLElement): boolean => {
  const type = el.getAttribute("data-type");
  return type === "column-list" || el.tagName.toLowerCase() === "tr";
};

export interface ElementHolder {
  readonly value: HTMLElement | null;
}
