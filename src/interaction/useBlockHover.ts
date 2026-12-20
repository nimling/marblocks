import { signal } from "../engine/signal";
import type { BlockEngine } from "../engine/BlockEngine";
import type { BlockId } from "../model/types";
import { schema } from "../model/schema";
import { getBlock, locate } from "../model/tree";
import { blockEl, blockRect, deepestBlockIdAt, rectInRoot, GUTTER_REACH, type ElementHolder } from "./dom";

const HIDE_DELAY = 240;
const TEXT_SELECTOR = ".mar-be-text";
const ALIGN_SELECTOR = "[data-handle-align]";
const LIST_TYPES = new Set(["bulletList", "orderedList", "taskList"]);

const holdsFlow = (kind: string | null): boolean => {
  const role = schema[kind ?? ""]?.role;
  return role === "nest" || role === "column" || role === "section";
};

const handleTargetId = (engine: BlockEngine, id: BlockId): BlockId => {
  let current = id;
  for (let i = 0; i < 32; i += 1) {
    const loc = locate(engine.doc.value, current);
    if (!loc) return current;
    const parentKind = loc.parentId
      ? getBlock(engine.doc.value, loc.parentId)?.kind ?? null
      : null;
    if (
      loc.parentId === null ||
      holdsFlow(parentKind) ||
      LIST_TYPES.has(parentKind ?? "")
    )
      return current;
    current = loc.parentId;
  }
  return current;
};

const topLevelId = (engine: BlockEngine, id: BlockId): BlockId => {
  let current = id;
  for (let i = 0; i < 32; i += 1) {
    const loc = locate(engine.doc.value, current);
    if (!loc || loc.parentId === null) return current;
    current = loc.parentId;
  }
  return current;
};

const resolveTarget = (
  engine: BlockEngine,
  root: HTMLElement,
  x: number,
  y: number,
  currentId: BlockId | null,
): BlockId | null => {
  if (currentId) {
    const cur = getBlock(engine.doc.value, currentId);
    if (cur && (cur.kind === "listItem" || cur.kind === "taskItem")) {
      const curEl = blockEl(root, currentId);
      if (curEl) {
        const r = blockRect(curEl);
        if (y >= r.top && y <= r.bottom) return currentId;
      }
    }
  }
  const deepest = deepestBlockIdAt(root, x, y);
  if (!deepest) return null;
  let target = handleTargetId(engine, deepest);
  for (let i = 0; i < 32; i += 1) {
    const loc = locate(engine.doc.value, target);
    const parentKind = loc?.parentId ? getBlock(engine.doc.value, loc.parentId)?.kind ?? "" : "";
    if (!loc?.parentId || schema[parentKind]?.role !== "nest") break;
    const el = blockEl(root, target);
    if (!el || x >= blockRect(el).left) break;
    target = handleTargetId(engine, loc.parentId);
  }
  const block = getBlock(engine.doc.value, target);
  if (block && LIST_TYPES.has(block.kind)) {
    const loc = locate(engine.doc.value, target);
    const parentKind = loc?.parentId
      ? getBlock(engine.doc.value, loc.parentId)?.kind ?? null
      : null;
    if (schema[parentKind ?? ""]?.role === "section") return null;
  }
  if (block && (block.kind === "listItem" || block.kind === "taskItem")) {
    const itemEl = blockEl(root, target);
    if (itemEl && x < blockRect(itemEl).left) {
      return topLevelId(engine, target);
    }
  }
  return target;
};

export const useBlockHover = (
  engine: BlockEngine,
  rootRef: ElementHolder,
  frameRef: ElementHolder,
  isDragging: { readonly value: boolean },
) => {
  const hoveredId = signal<BlockId | null>(null);
  const top = signal(0);
  const left = signal(0);
  const overHandle = signal(false);
  const menuOpen = signal(false);
  let raf = 0;
  let bound: HTMLElement | null = null;
  let hideTimer: number | undefined;

  const cancelHide = (): void => {
    if (hideTimer === undefined) return;
    window.clearTimeout(hideTimer);
    hideTimer = undefined;
  };

  const scheduleHide = (): void => {
    cancelHide();
    hideTimer = window.setTimeout(() => {
      hideTimer = undefined;
      if (overHandle.value || menuOpen.value || isDragging.value) return;
      hoveredId.value = null;
    }, HIDE_DELAY);
  };

  overHandle.subscribe(() => {
    if (overHandle.value) cancelHide();
    else scheduleHide();
  });

  const position = (): void => {
    const root = rootRef.value;
    const frame = frameRef.value;
    if (!hoveredId.value || !root || !frame) return;
    const el = blockEl(root, hoveredId.value);
    if (!el) return;
    const box = rectInRoot(el, frame);
    const marked = el.matches(ALIGN_SELECTOR) ? el : el.querySelector<HTMLElement>(ALIGN_SELECTOR);
    const found = el.matches(TEXT_SELECTOR) ? el : el.querySelector<HTMLElement>(TEXT_SELECTOR);
    const text =
      marked ?? (found && rectInRoot(found, frame).top - box.top < box.height / 2 ? found : null);
    const line = text ?? el;
    const r = rectInRoot(line, frame);
    const cs = getComputedStyle(line);
    const padTop = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.borderTopWidth) || 0);
    const padBottom = (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    const fontSize = parseFloat(cs.fontSize) || 16;
    let lineH = parseFloat(cs.lineHeight);
    if (!Number.isFinite(lineH)) lineH = fontSize * 1.4;
    const contentH = r.height - padTop - padBottom;
    const center =
      !text
        ? r.top + r.height / 2
        : contentH <= lineH * 1.4
          ? r.top + padTop + contentH / 2
          : r.top + padTop + lineH / 2;
    top.value = center + frame.scrollTop - frame.clientTop;
    let anchorLeft = box.left;
    let cur = locate(engine.doc.value, hoveredId.value);
    while (cur?.parentId) {
      const parent = getBlock(engine.doc.value, cur.parentId);
      if (schema[parent?.kind ?? ""]?.role === "section") {
        const sectionEl = blockEl(root, cur.parentId);
        if (sectionEl) anchorLeft = rectInRoot(sectionEl, frame).left;
        break;
      }
      cur = locate(engine.doc.value, cur.parentId);
    }
    left.value = anchorLeft + frame.scrollLeft - frame.clientLeft;
  };

  const onPointerMove = (e: PointerEvent): void => {
    overHandle.value = false;
    cancelHide();
    if (menuOpen.value || isDragging.value) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const root = rootRef.value;
      if (!root) return;
      const id = resolveTarget(engine, root, e.clientX, e.clientY, hoveredId.value);
      if (id !== hoveredId.value) {
        hoveredId.value = id;
        position();
      }
    });
  };

  const onGutterMove = (e: PointerEvent): void => {
    const root = rootRef.value;
    const target = e.target as Node | null;
    if (!root || !target || root.contains(target) || !target.contains(root)) return;
    const r = root.getBoundingClientRect();
    if (e.clientX >= r.left || e.clientX < r.left - GUTTER_REACH) return;
    if (e.clientY < r.top || e.clientY > r.bottom) return;
    onPointerMove(e);
  };

  const onPointerLeave = (e: PointerEvent): void => {
    const to = e.relatedTarget as HTMLElement | null;
    if (to?.closest(".mar-block-handle-group")) {
      overHandle.value = true;
      return;
    }
    if (menuOpen.value) return;
    scheduleHide();
  };

  const destroy = (): void => {
    bound?.removeEventListener("pointermove", onPointerMove);
    bound?.removeEventListener("pointerleave", onPointerLeave);
    bound?.ownerDocument.removeEventListener("pointermove", onGutterMove);
    bound = null;
    cancelAnimationFrame(raf);
    cancelHide();
  };

  const bind = (): void => {
    const root = rootRef.value;
    if (!root || root === bound) return;
    destroy();
    bound = root;
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerleave", onPointerLeave);
    root.ownerDocument.addEventListener("pointermove", onGutterMove);
  };

  return {
    hoveredId,
    top,
    left,
    overHandle,
    menuOpen,
    visible: (): boolean => !!hoveredId.value && !isDragging.value,
    bind,
    destroy,
    reposition: position,
  };
};
