import { contentString } from "../serialize/json";
import type { MarDocument } from "../model/types";
import type { MarBlockHeadingNumbering } from "../types/marBlockEditor.types";
import { documentView, shownFrontmatter, visibleRoot } from "../render/documentView";
import type { ReaderEngine } from "../reader/engine";
import { createMountedReader, updateMountedReader, type MountedReaderOptions } from "../reader/mount";
import { createReaderSurface } from "../reader/surface";
import { drawFrontmatter } from "./frontmatter";
import { createReaderTree } from "./readerRender";

export interface BlockReaderOptions extends Omit<MountedReaderOptions, "content"> {
  value?: MarDocument | string;
  headingNumbering?: MarBlockHeadingNumbering;
  /** Draws the document front matter as a table above the blocks. Hidden by default. */
  showFrontmatter?: boolean;
  onSectionChange?: (state: { index: number; count: number }) => void;
  aside?: (scope: { engine: ReaderEngine }) => Node;
  before?: (scope: { engine: ReaderEngine }) => Node;
  after?: (scope: { engine: ReaderEngine }) => Node;
  steps?: (scope: {
    index: number;
    count: number;
    previous: () => void;
    next: () => void;
    goTo: (index: number) => void;
  }) => Node;
}

export interface BlockReaderHandle {
  engine: ReaderEngine;
  update: (options: Partial<BlockReaderOptions>) => void;
  sectionIndex: () => number;
  sectionCount: () => number;
  goToSection: (index: number) => void;
  nextSection: () => void;
  previousSection: () => void;
  destroy: () => void;
}

const div = (className: string): HTMLDivElement => {
  const el = document.createElement("div");
  el.className = className;
  return el;
};

const readerOptions = (options: BlockReaderOptions): MountedReaderOptions => {
  const {
    value,
    headingNumbering: _numbering,
    showFrontmatter: _showFrontmatter,
    onSectionChange: _section,
    aside: _aside,
    before: _before,
    after: _after,
    steps: _steps,
    ...rest
  } = options;
  return { ...rest, content: value ?? "" };
};

export const mountBlockReader = (target: HTMLElement, initial: BlockReaderOptions = {}): BlockReaderHandle => {
  let options = initial;
  const mounted = createMountedReader(readerOptions(options));
  const { engine } = mounted;
  const reader = createReaderSurface(engine);

  const frame = div("mar-block-editor mar-block-editor-readonly mar-block-reader");
  const content = div("mar-block-editor-content");
  const frontmatter = document.createElement("dl");
  frontmatter.className = "mar-frontmatter";
  const surfaceEl = div("mar-block-surface");
  const pageNumber = div("mar-block-page-number");
  const steps = div("mar-block-reader-steps");
  const afterEl = options.after?.({ engine }) ?? null;
  const beforeEl = options.before?.({ engine });
  const asideEl = options.aside?.({ engine });
  if (beforeEl) content.append(beforeEl);
  content.append(surfaceEl);
  if (afterEl) content.append(afterEl);
  if (asideEl) frame.append(asideEl);
  frame.append(content);
  target.appendChild(frame);

  const tree = createReaderTree(engine, surfaceEl);
  let sectionIndex = 0;
  let drawnVars: string[] = [];
  let emitted = "";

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

  const show = (el: HTMLElement, visible: boolean): void => {
    if (visible && el.parentNode !== content) content.insertBefore(el, afterEl);
    if (!visible && el.parentNode) el.parentNode.removeChild(el);
  };

  let scheduled = false;
  const render = (): void => {
    scheduled = false;
    const doc = engine.doc.value;
    const view = documentView(doc);
    const count = view.stepped ? view.sections.length : 0;
    if (count && sectionIndex > count - 1) sectionIndex = count - 1;

    content.style.setProperty("--mar-block-width", view.width ?? "");
    content.className = view.cssClass ? `mar-block-editor-content ${view.cssClass}` : "mar-block-editor-content";
    for (const name of drawnVars) if (!(name in view.cssVars)) content.style.removeProperty(name);
    drawnVars = Object.keys(view.cssVars);
    for (const [name, value] of Object.entries(view.cssVars)) content.style.setProperty(name, value);

    const shown = shownFrontmatter(view, options.showFrontmatter);
    if (shown.length) drawFrontmatter(frontmatter, shown);
    if (shown.length && frontmatter.parentNode !== content) content.insertBefore(frontmatter, surfaceEl);
    if (!shown.length && frontmatter.parentNode) frontmatter.remove();
    tree.render(visibleRoot(doc, view, sectionIndex));
    reader.bind(surfaceEl);

    show(pageNumber, !!view.numbering && view.pageNumber);
    if (view.numbering) {
      pageNumber.setAttribute("data-format", String(view.numbering.format));
      pageNumber.setAttribute("data-position", String(view.numbering.position));
      pageNumber.style.setProperty("--mar-page-from", String(view.numbering.from));
      pageNumber.style.setProperty("--mar-page-count", String(view.pageCount));
    }

    show(steps, view.stepped);
    if (view.stepped) {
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
  };

  const schedule = (): void => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      if (scheduled) render();
    });
  };

  const stops = [engine.doc, engine.numbering, engine.redraw].map((signal) => signal.subscribe(schedule));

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
      updateMountedReader(mounted, readerOptions(options));
      if ("value" in patch && patch.value !== before.value && !mounted.hosted) {
        if (contentString(patch.value) !== engine.getValue()) engine.setContent(patch.value ?? "");
      }
      if ("headingNumbering" in patch) applyNumbering(options.headingNumbering);
      render();
    },
    sectionIndex: () => sectionIndex,
    sectionCount: () => {
      const view = documentView(engine.doc.value);
      return view.stepped ? view.sections.length : 0;
    },
    goToSection,
    nextSection: () => goToSection(sectionIndex + 1),
    previousSection: () => goToSection(sectionIndex - 1),
    destroy: () => {
      scheduled = false;
      stops.forEach((stop) => stop());
      tree.destroy();
      reader.destroy();
      mounted.destroy();
      if (frame.parentNode === target) target.removeChild(frame);
    },
  };
};
