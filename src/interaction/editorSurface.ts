import type { BlockEngine } from "../engine/BlockEngine";
import { afterRender } from "../engine/signal";
import { stopHostData } from "../engine/hostData";
import type { MarDocument, MarkType } from "../model/types";
import { useBlockHover } from "./useBlockHover";
import { useBlockDrag } from "./useBlockDrag";
import { useSuggest } from "./useSuggest";
import { useMention } from "./useMention";
import { openBlockMenu } from "./useBlockMore";
import { useBlockSelect } from "./useBlockSelect";
import { blockEl, blockIdOf } from "./dom";
import { selectionRange } from "../selection/domMap";
import { blockTextLength, selectOutwards } from "../selection/outwards";
import { toggleMark } from "../ops/marks";
import { acceptsAtRoot } from "../ops/blocks";
import {
  marBlocksFromMarkdown,
  marDocumentToMarkdown,
  marBlockRangeToMarkdown,
} from "../serialize/markdown";
import { ancestorContentLocked, childIds, getBlock, insertBlock, isBlockLocked, locate, moveBlock, putBlocks, removeBlock } from "../model/tree";

export interface EditorSurfaceOptions {
  shortcuts: () => boolean;
  clipboard: () => boolean;
}

const markKeys: Record<string, MarkType> = { b: "bold", i: "italic", e: "code" };
const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

const looksLikeMarkdownDoc = (text: string): boolean => {
  const t = text.trim();
  if (!t) return false;
  if (t.includes("\n")) return true;
  return /^(#{1,6}\s|[-*]\s|\d+\.\s|>\s|`{3}|\||!\[)/.test(t);
};

const caretBlockEl = (): HTMLElement | null => {
  const anchor = window.getSelection()?.anchorNode ?? null;
  const host = anchor instanceof Element ? anchor : anchor?.parentElement;
  return (host?.closest("[data-block-id]") as HTMLElement | null) ?? null;
};

export const createEditorSurface = (engine: BlockEngine, options: EditorSurfaceOptions) => {
  const surfaceEl: { value: HTMLElement | null } = { value: null };
  const frameEl: { value: HTMLElement | null } = { value: null };
  let bound: HTMLElement | null = null;

  const drag = useBlockDrag(engine, surfaceEl, frameEl);
  const hover = useBlockHover(engine, surfaceEl, frameEl, drag.dragging);
  const suggest = useSuggest(engine, surfaceEl);
  const mention = useMention(engine, surfaceEl);
  const select = useBlockSelect(engine, surfaceEl);

  const authoring = (): boolean => engine.doc.value.type === "template";

  const hoveredLocked = (): boolean => {
    if (authoring()) return false;
    const id = hover.hoveredId.value;
    if (!id) return false;
    const block = getBlock(engine.doc.value, id);
    return !!block && (isBlockLocked(block) || ancestorContentLocked(engine.doc.value, id));
  };

  let moveTimer: number | undefined;
  let movingEl: HTMLElement | null = null;
  const flashMove = (primaryId: string, fallbackId: string): void => {
    afterRender(() => {
      if (moveTimer !== undefined) {
        window.clearTimeout(moveTimer);
        movingEl?.classList.remove("mar-block-moving");
      }
      const target =
        (surfaceEl.value?.querySelector(`[data-block-id="${primaryId}"]`) ??
          surfaceEl.value?.querySelector(`[data-block-id="${fallbackId}"]`)) as
          | HTMLElement
          | null;
      if (!target) return;
      movingEl = target;
      target.classList.add("mar-block-moving");
      moveTimer = window.setTimeout(() => {
        target.classList.remove("mar-block-moving");
        movingEl = null;
        moveTimer = undefined;
      }, 700);
    });
  };

  const onKeydown = (e: KeyboardEvent): void => {
    if (!options.shortcuts()) return;
    const mod = e.metaKey || e.ctrlKey;
    if (e.shiftKey && !mod && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      if (select.extendVertically(e.key === "ArrowUp" ? -1 : 1)) e.preventDefault();
      return;
    }
    if (e.shiftKey && !mod && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      if (select.extendHorizontally(e.key === "ArrowLeft" ? -1 : 1)) e.preventDefault();
      return;
    }
    if (!mod && !e.shiftKey && !e.altKey && ARROWS.includes(e.key)) {
      if (select.collapse(e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1)) {
        e.preventDefault();
      }
      return;
    }
    if (!mod && (e.key === "Backspace" || e.key === "Delete")) {
      if (select.deleteSelected()) e.preventDefault();
      return;
    }
    if (!mod) return;
    const key = e.key.toLowerCase();
    if (key === "a" && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const next = selectOutwards(engine.doc.value, engine.selection.value, engine.currentBlockId());
      if (next) engine.setSelection(next);
      return;
    }
    if (key === "z" && !e.shiftKey) {
      e.preventDefault();
      engine.undo();
      return;
    }
    if ((key === "z" && e.shiftKey) || key === "y") {
      e.preventDefault();
      engine.redo();
      return;
    }
    if (e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      e.stopPropagation();
      const el = caretBlockEl();
      const sel = engine.selection.value;
      const fromSel =
        sel?.kind === "text"
          ? sel.anchor.blockId
          : sel?.kind === "node"
            ? sel.blockId
            : sel?.kind === "blocks"
              ? sel.ids[0] ?? null
              : null;
      const id = (el ? blockIdOf(el) : null) ?? fromSel;
      if (!id) return;
      const doc0 = engine.doc.value;
      let movableId = id;
      const inner = locate(doc0, id);
      if (inner?.parentId) {
        const parent = getBlock(doc0, inner.parentId);
        if (parent && (parent.kind === "listItem" || parent.kind === "taskItem")) {
          movableId = parent.id;
        }
      }
      const loc = locate(doc0, movableId);
      if (!loc) return;
      const movable = getBlock(doc0, movableId);
      if (!authoring() && movable && (isBlockLocked(movable) || ancestorContentLocked(doc0, movableId))) return;
      const dir = e.key === "ArrowUp" ? -1 : 1;
      const target = loc.index + dir;
      if (target < 0 || target >= loc.siblings.length) return;
      const parentId = loc.parentId;
      engine.dispatch((doc) => ({
        doc: moveBlock(doc, movableId, parentId, target),
        selection: engine.selection.value,
      }));
      flashMove(movableId, id);
      return;
    }
    const markType = key === "s" && e.shiftKey ? "strike" : markKeys[key];
    if (!markType) return;
    const el = caretBlockEl();
    if (!el) return;
    const range = selectionRange(el);
    const id = blockIdOf(el);
    if (!range || !id) return;
    e.preventDefault();
    engine.dispatch((doc) => toggleMark(doc, id, range.from, range.to, markType));
  };

  const onCopy = (e: ClipboardEvent): void => {
    if (!options.clipboard()) return;
    const surface = surfaceEl.value;
    if (!surface) return;
    const model = engine.selection.value;
    let ids: string[];
    if (model?.kind === "blocks") {
      ids = model.ids;
    } else {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      ids = engine.doc.value.root.filter((id) => {
        const el = blockEl(surface, id);
        return el ? range.intersectsNode(el) : false;
      });
    }
    if (!ids.length) return;
    let md = marDocumentToMarkdown({ ...engine.doc.value, root: ids });
    if (ids.length === 1) {
      const only = getBlock(engine.doc.value, ids[0] as string);
      const el = only ? blockEl(surface, only.id) : null;
      const within = el ? selectionRange(el) : null;
      const whole = only ? blockTextLength(only) : 0;
      if (only && within && !(within.from === 0 && within.to === whole)) {
        const partial = marBlockRangeToMarkdown(only, within.from, within.to);
        if (partial) md = partial;
      }
    }
    if (!md) return;
    e.clipboardData?.setData("text/plain", md);
    e.preventDefault();
  };

  const onPaste = (e: ClipboardEvent): void => {
    if (!options.clipboard()) return;
    if (!engine.editable.value) return;
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (!looksLikeMarkdownDoc(text)) return;
    const el = caretBlockEl();
    const id = el ? blockIdOf(el) : null;
    const containerId = id ? locate(engine.doc.value, id)?.parentId ?? null : null;
    const container = containerId ? getBlock(engine.doc.value, containerId) : null;
    const parsed = marBlocksFromMarkdown(text, container?.kind);
    if (!parsed.root.length) return;
    e.preventDefault();
    engine.dispatch((doc) => {
      const seeded = putBlocks(doc, Object.values(parsed.blocks));
      const place = (parentId: string | null, from: number): MarDocument => {
        let d = seeded;
        let idx = from;
        for (const pastedId of parsed.root) {
          const block = parsed.blocks[pastedId];
          if (!block) continue;
          d = insertBlock(d, block, parentId, idx);
          idx += 1;
        }
        return d;
      };
      if (!id) {
        const refused = parsed.root.some((pastedId) => {
          const block = parsed.blocks[pastedId];
          return !!block && !acceptsAtRoot(seeded, block.kind);
        });
        if (!refused) return { doc: place(null, seeded.root.length), selection: null };
        const lastRootId = [...seeded.root]
          .reverse()
          .find((rootId) => acceptsAtRoot(seeded, seeded.blocks[rootId]?.kind ?? ""));
        if (!lastRootId) return { doc };
        return {
          doc: place(lastRootId, childIds(getBlock(seeded, lastRootId)).length),
          selection: null,
        };
      }
      const loc = locate(seeded, id);
      if (!loc) return { doc };
      const cur = getBlock(seeded, id);
      const isEmpty =
        cur?.kind === "paragraph" && !(Array.isArray(cur.content) && cur.content.length);
      let d = place(loc.parentId, isEmpty ? loc.index : loc.index + 1);
      if (isEmpty) d = removeBlock(d, id);
      return { doc: d, selection: null };
    });
  };

  let handleMoved = false;
  const stopDragWatch = drag.dragging.subscribe(() => {
    if (drag.dragging.value) handleMoved = true;
  });

  const dragStart = (e: PointerEvent): void => {
    handleMoved = false;
    if (hoveredLocked() || hover.menuOpen.value) return;
    if (hover.hoveredId.value) drag.start(e, hover.hoveredId.value);
  };

  const openMenu = (e: { currentTarget: EventTarget | null }): void => {
    if (handleMoved) return;
    const id = hover.hoveredId.value;
    if (!id) return;
    hover.menuOpen.value = true;
    const selected = engine.selection.value;
    const ids =
      selected?.kind === "blocks" && selected.ids.includes(id) ? selected.ids : [id];
    openBlockMenu(engine, ids, e.currentTarget as HTMLElement, () => {
      hover.menuOpen.value = false;
    });
  };

  const unbind = (): void => {
    bound?.removeEventListener("keydown", onKeydown);
    bound?.removeEventListener("copy", onCopy);
    bound?.removeEventListener("paste", onPaste);
    bound = null;
  };

  const bind = (surface: HTMLElement | null, frame: HTMLElement | null): void => {
    surfaceEl.value = surface;
    frameEl.value = frame;
    if (!surface || surface === bound) return;
    unbind();
    bound = surface;
    surface.addEventListener("keydown", onKeydown);
    surface.addEventListener("copy", onCopy);
    surface.addEventListener("paste", onPaste);
    hover.bind();
    suggest.bind();
    mention.bind();
    select.bind();
  };

  const destroy = (): void => {
    unbind();
    stopDragWatch();
    if (moveTimer !== undefined) window.clearTimeout(moveTimer);
    hover.destroy();
    drag.destroy();
    suggest.destroy();
    mention.destroy();
    select.destroy();
    stopHostData(engine);
    surfaceEl.value = null;
    frameEl.value = null;
  };

  return {
    hover,
    drag,
    bind,
    destroy,
    hoveredLocked,
    handleVisible: (): boolean => hover.visible() && !!hover.hoveredId.value && !hoveredLocked(),
    dragStart,
    openMenu,
    startExternalDrag: (
      e: PointerEvent,
      opts: { label: string; icon?: string; insert: (ctx: { engine: BlockEngine }) => void },
    ): void =>
      drag.startExternal(e, {
        label: opts.label,
        insert: (eng) => opts.insert({ engine: eng }),
      }),
  };
};

export const createReaderSurface = (engine: BlockEngine) => {
  const surfaceEl: { value: HTMLElement | null } = { value: null };
  const mention = useMention(engine, surfaceEl);
  return {
    bind: (surface: HTMLElement | null): void => {
      surfaceEl.value = surface;
      mention.bind();
    },
    destroy: (): void => {
      mention.destroy();
      stopHostData(engine);
    },
  };
};
