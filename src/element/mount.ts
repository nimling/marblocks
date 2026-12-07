import { contentString } from "../serialize/json";
import type { BlockEngine } from "../engine/BlockEngine";
import { createMountedEngine, updateMountedEngine, type MountedEngineOptions } from "../engine/editor";
import type { FrontmatterEntry, MarDocument, MarDocumentMode } from "../model/types";
import type { MarBlockHeadingNumbering } from "../types/marBlockEditor.types";
import { documentView, visibleRoot } from "../render/documentView";
import { createEditorSurface, createReaderSurface } from "../interaction/editorSurface";
import { setFrontmatter } from "../ops/blocks";
import type { RemotePeer } from "../collab/peers";
import { createTreeRenderer } from "./render";
import { resolveBlockPart, type ElementView } from "./registry";

export interface BlockEditorOptions extends Omit<MountedEngineOptions, "content" | "editable" | "onUpdate"> {
  value?: MarDocument | string;
  mode?: MarDocumentMode;
  headingNumbering?: MarBlockHeadingNumbering;
  shortcuts?: boolean;
  clipboard?: boolean;
  dragGhostTo?: string | HTMLElement;
  onChange?: (value: string) => void;
  onSectionChange?: (state: { index: number; count: number }) => void;
  aside?: (scope: { engine: BlockEngine }) => Node;
  before?: (scope: { engine: BlockEngine }) => Node;
  after?: (scope: { engine: BlockEngine }) => Node;
  properties?: (scope: {
    entries: FrontmatterEntry[];
    editable: boolean;
    change: (entries: FrontmatterEntry[]) => void;
    engine: BlockEngine;
  }) => ElementView;
  handle?: (scope: {
    blockId: string;
    locked: boolean;
    dragStart: (e: PointerEvent) => void;
    openMenu: (e: { currentTarget: EventTarget | null }) => void;
  }) => Node;
  steps?: (scope: {
    index: number;
    count: number;
    previous: () => void;
    next: () => void;
    goTo: (index: number) => void;
  }) => Node;
}

export interface BlockEditorHandle {
  engine: BlockEngine;
  update: (options: Partial<BlockEditorOptions>) => void;
  getMarkdown: () => string;
  getHTML: () => string;
  sectionIndex: () => number;
  sectionCount: () => number;
  goToSection: (index: number) => void;
  nextSection: () => void;
  previousSection: () => void;
  startExternalDrag: ReturnType<typeof createEditorSurface>["startExternalDrag"];
  destroy: () => void;
}

const div = (className: string): HTMLDivElement => {
  const el = document.createElement("div");
  el.className = className;
  return el;
};

const engineOptions = (options: BlockEditorOptions): MountedEngineOptions => {
  const {
    value,
    mode,
    headingNumbering: _numbering,
    shortcuts: _shortcuts,
    clipboard: _clipboard,
    dragGhostTo: _ghost,
    onChange,
    onSectionChange: _section,
    aside: _aside,
    before: _before,
    after: _after,
    properties: _properties,
    handle: _handle,
    steps: _steps,
    ...rest
  } = options;
  return { ...rest, content: value ?? "", editable: (mode ?? "edit") === "edit", onUpdate: onChange };
};

export const mountBlockEditor = (target: HTMLElement, initial: BlockEditorOptions = {}): BlockEditorHandle => {
  let options = initial;
  const mounted = createMountedEngine(engineOptions(options));
  const { engine, binding } = mounted;
  const surface = createEditorSurface(engine, {
    shortcuts: () => options.shortcuts ?? true,
    clipboard: () => options.clipboard ?? true,
  });
  const reader = createReaderSurface(engine);
  const { hover, drag } = surface;

  const frame = div("mar-block-editor");
  const content = div("mar-block-editor-content");
  const properties = div("mar-block-properties");
  const surfaceEl = div("mar-block-surface");
  const cursors = div("mar-remote-cursors");
  const pageNumber = div("mar-block-page-number");
  const steps = div("mar-block-reader-steps");
  const handle = div("mar-block-handle-group");
  const ghost = div("mar-block-drag-ghost");
  cursors.setAttribute("aria-hidden", "true");
  handle.setAttribute("contenteditable", "false");
  const afterEl = options.after?.({ engine }) ?? null;
  const beforeEl = options.before?.({ engine });
  const asideEl = options.aside?.({ engine });
  if (beforeEl) content.append(beforeEl);
  content.append(properties, surfaceEl);
  if (afterEl) content.append(afterEl);
  if (asideEl) frame.append(asideEl);
  frame.append(content);
  target.appendChild(frame);

  const tree = createTreeRenderer(engine, surfaceEl);
  let sectionIndex = 0;
  let propertyTable: ElementView | null = null;
  let emitted = "";
  let handled = "";

  const more = document.createElement("button");
  more.type = "button";
  more.title = "Options, drag to move";
  more.className = "mar-block-handle-more";
  const icon = resolveBlockPart("icon")?.mount({ icon: "more-vert" });
  if (icon) more.appendChild(icon.el);
  else more.innerHTML = '<span aria-hidden="true">⋮</span>';
  more.addEventListener("pointerdown", surface.dragStart);
  more.addEventListener("click", surface.openMenu);
  handle.appendChild(more);
  handle.addEventListener("pointerenter", () => {
    hover.overHandle.value = true;
  });
  handle.addEventListener("pointerleave", () => {
    hover.overHandle.value = false;
  });

  const stepButton = (title: string, glyph: string, run: () => void): HTMLButtonElement => {
    const button = document.createElement("button");
    button.type = "button";
    button.title = title;
    button.className = "mar-block-reader-step-btn";
    button.innerHTML = `<span aria-hidden="true">${glyph}</span>`;
    button.addEventListener("click", run);
    return button;
  };
  const stepLabel = document.createElement("span");
  stepLabel.className = "mar-block-reader-step";
  const goToSection = (index: number): void => {
    const last = documentView(engine.doc.value).sections.length - 1;
    if (last < 0) return;
    sectionIndex = Math.min(Math.max(index, 0), last);
    render();
  };
  const previous = stepButton("Previous section", "‹", () => goToSection(sectionIndex - 1));
  const next = stepButton("Next section", "›", () => goToSection(sectionIndex + 1));
  steps.append(previous, stepLabel, next);

  const setProperties = (entries: FrontmatterEntry[]): void =>
    engine.dispatch((doc) => setFrontmatter(doc, entries));

  const show = (el: HTMLElement, visible: boolean, parent: Node): void => {
    if (visible && el.parentNode !== parent) {
      const steady = parent === content && el === pageNumber && steps.parentNode === content ? steps : null;
      parent.insertBefore(el, steady ?? (parent === content ? afterEl : null));
    }
    if (!visible && el.parentNode) el.parentNode.removeChild(el);
  };

  const drawCursors = (peers: RemotePeer[]): void => {
    const box = surfaceEl.getBoundingClientRect();
    cursors.replaceChildren(
      ...peers.flatMap((peer) => {
        const el = peer.selection
          ? surfaceEl.querySelector<HTMLElement>(`[data-block-id="${peer.selection.blockId}"]`)
          : null;
        if (!el) return [];
        const rect = el.getBoundingClientRect();
        const cursor = div("mar-remote-cursor");
        cursor.style.cssText = `top:${rect.top - box.top}px;left:${rect.left - box.left}px;height:${rect.height}px;border-color:${peer.user.color}`;
        const label = document.createElement("span");
        label.className = "mar-remote-cursor-label";
        label.style.background = peer.user.color;
        label.textContent = peer.user.name;
        cursor.appendChild(label);
        return [cursor];
      }),
    );
  };

  let scheduled = false;
  const render = (): void => {
    scheduled = false;
    const doc = engine.doc.value;
    const view = documentView(doc);
    const editable = engine.editable.value;
    const count = view.stepped ? view.sections.length : 0;
    if (count && sectionIndex > count - 1) sectionIndex = count - 1;

    frame.className = editable
      ? "mar-block-editor"
      : "mar-block-editor mar-block-editor-readonly mar-block-reader";
    content.style.setProperty("--mar-block-width", view.width ?? "");
    content.style.setProperty("--mar-block-inset", view.padding ?? "");
    surfaceEl.className = editable && view.empty ? "mar-block-surface mar-block-surface-empty" : "mar-block-surface";

    const part = options.properties
      ? { mount: (scope: Record<string, unknown>) => (options.properties as NonNullable<BlockEditorOptions["properties"]>)({ ...(scope as { entries: FrontmatterEntry[]; editable: boolean; change: (entries: FrontmatterEntry[]) => void }), engine }) }
      : resolveBlockPart("propertyTable");
    const props = { entries: view.frontmatter, editable, change: setProperties };
    if (part && (view.frontmatter.length || options.properties)) {
      if (propertyTable) propertyTable.update?.(props);
      else {
        propertyTable = part.mount(props);
        properties.appendChild(propertyTable.el);
      }
    } else if (propertyTable) {
      propertyTable.destroy?.();
      properties.replaceChildren();
      propertyTable = null;
    }

    if (cursors.parentNode) cursors.parentNode.removeChild(cursors);
    tree.render(editable ? doc.root : visibleRoot(doc, view, sectionIndex));
    if (editable) surface.bind(surfaceEl, frame);
    else reader.bind(surfaceEl);

    if (editable && binding) {
      surfaceEl.appendChild(cursors);
      drawCursors(binding.peers.value);
    }

    show(pageNumber, !!view.numbering && view.pageNumber, content);
    if (view.numbering) {
      pageNumber.setAttribute("data-format", String(view.numbering.format));
      pageNumber.setAttribute("data-position", String(view.numbering.position));
      pageNumber.style.setProperty("--mar-page-from", String(view.numbering.from));
      pageNumber.style.setProperty("--mar-page-count", String(view.pageCount));
    }

    show(steps, !editable && view.stepped, content);
    if (!editable && view.stepped) {
      if (options.steps) {
        steps.replaceChildren(
          options.steps({
            index: sectionIndex,
            count,
            previous: () => goToSection(sectionIndex - 1),
            next: () => goToSection(sectionIndex + 1),
            goTo: goToSection,
          }),
        );
      }
      previous.disabled = sectionIndex === 0;
      next.disabled = sectionIndex >= count - 1;
      stepLabel.textContent = `${sectionIndex + 1} / ${count}`;
      const state = `${sectionIndex}/${count}`;
      if (state !== emitted) {
        emitted = state;
        options.onSectionChange?.({ index: sectionIndex, count });
      }
    }

    const hoveredId = hover.hoveredId.value;
    if (options.handle && hoveredId && hoveredId !== handled) {
      handled = hoveredId;
      handle.replaceChildren(
        options.handle({
          blockId: hoveredId,
          locked: surface.hoveredLocked(),
          dragStart: surface.dragStart,
          openMenu: surface.openMenu,
        }),
      );
    }
    show(handle, editable && surface.handleVisible() && !!hoveredId, frame);
    handle.style.top = `${hover.top.value}px`;
    handle.style.left = `${hover.left.value}px`;

    const ghostTo = options.dragGhostTo ?? "body";
    const ghostTarget = typeof ghostTo === "string" ? document.querySelector(ghostTo) : ghostTo;
    if (editable && drag.dragging.value && drag.ghostHtml.value && ghostTarget) {
      ghost.className = drag.ghostChip.value ? "mar-block-drag-ghost mar-block-drag-ghost-chip" : "mar-block-drag-ghost";
      ghost.style.cssText = `top:${drag.ghostY.value + 6}px;left:${drag.ghostX.value + 6}px;width:max-content;max-width:36.5714em`;
      if (ghost.innerHTML !== drag.ghostHtml.value) ghost.innerHTML = drag.ghostHtml.value;
      show(ghost, true, ghostTarget);
    } else {
      show(ghost, false, frame);
    }
  };

  const schedule = (): void => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      if (scheduled) render();
    });
  };

  const signals = [
    engine.doc,
    engine.selection,
    engine.editable,
    engine.numbering,
    hover.hoveredId,
    hover.top,
    hover.left,
    drag.dragging,
    drag.ghostHtml,
    drag.ghostChip,
    drag.ghostX,
    drag.ghostY,
    ...(binding ? [binding.peers] : []),
  ];
  const stops = signals.map((signal) => signal.subscribe(schedule));

  const applyNumbering = (numbering: MarBlockHeadingNumbering | undefined): void => {
    if (!numbering) return;
    if (
      numbering.enabled !== engine.numbering.value.enabled ||
      numbering.startLevel !== engine.numbering.value.startLevel
    ) {
      engine.setNumbering(numbering.enabled, numbering.startLevel);
    }
  };

  applyNumbering(options.headingNumbering);
  render();

  return {
    engine,
    update: (patch) => {
      const before = options;
      options = { ...options, ...patch };
      updateMountedEngine(mounted, engineOptions(options));
      if ("value" in patch && patch.value !== before.value && !mounted.hosted && !binding) {
        if (contentString(patch.value) !== engine.getValue()) engine.setContent(patch.value ?? "");
      }
      if ("mode" in patch) engine.setEditable((options.mode ?? "edit") !== "read");
      if ("headingNumbering" in patch) applyNumbering(options.headingNumbering);
      render();
    },
    getMarkdown: () => engine.getMarkdown(),
    getHTML: () => engine.getHTML(),
    sectionIndex: () => sectionIndex,
    sectionCount: () => {
      const view = documentView(engine.doc.value);
      return view.stepped ? view.sections.length : 0;
    },
    goToSection,
    nextSection: () => goToSection(sectionIndex + 1),
    previousSection: () => goToSection(sectionIndex - 1),
    startExternalDrag: surface.startExternalDrag,
    destroy: () => {
      scheduled = false;
      stops.forEach((stop) => stop());
      tree.destroy();
      propertyTable?.destroy?.();
      icon?.destroy?.();
      surface.destroy();
      reader.destroy();
      mounted.destroy();
      show(ghost, false, frame);
      if (frame.parentNode === target) target.removeChild(frame);
    },
  };
};

export const mountBlockReader = (
  target: HTMLElement,
  options: Omit<BlockEditorOptions, "mode" | "shortcuts" | "clipboard" | "dragGhostTo" | "onChange"> = {},
): BlockEditorHandle => mountBlockEditor(target, { ...options, mode: "read" });
