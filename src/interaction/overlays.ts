import type { BlockMenuOverlay, EditorOverlay, SlashMenuOverlay } from "../engine/config";
import { mentionCardBody } from "../reader/overlays";
import { createOverlayHost, make, type OverlayBody, type OverlayTarget, type Overlays } from "../render/overlayHost";

export type { OverlayTarget };

const GLYPHS: Record<string, string> = {
  "align-center": "≡",
  "align-left": "≡",
  "align-right": "≡",
  "arrow-down": "↓",
  "arrow-left": "←",
  "arrow-right": "→",
  "arrow-up": "↑",
  "arrows-alt": "✥",
  "arrows-horizontal": "↔",
  book: "▥",
  bookmark: "⚑",
  calendar: "▦",
  "chart-bar": "▮",
  "check-square": "☑",
  "chevron-right": "›",
  "circle-check": "✓",
  "circle-error": "✕",
  clock: "◷",
  "cloud-sun": "☁",
  code: "</>",
  comment: "❝",
  copy: "⧉",
  download: "⤓",
  expand: "⤢",
  file: "▯",
  "file-font": "Aa",
  "file-pdf": "PDF",
  "file-text": "▤",
  "full-width": "↔",
  hashtag: "#",
  "heading-1": "H1",
  "heading-2": "H2",
  "heading-3": "H3",
  "heading-4": "H4",
  "heading-5": "H5",
  "heading-6": "H6",
  "id-card": "▭",
  image: "▣",
  images: "▦",
  info: "ⓘ",
  link: "∞",
  list: "☰",
  "list-check": "☑",
  lock: "■",
  "map-pin": "⌖",
  menu: "☰",
  mic: "●",
  minus: "—",
  music: "♪",
  newspaper: "▤",
  "open-in-new": "↗",
  palette: "◐",
  plus: "+",
  printer: "⎙",
  refresh: "↻",
  repeat: "↻",
  search: "⌕",
  shrink: "⤡",
  sidebar: "◧",
  sitemap: "⑂",
  sort: "⇅",
  square: "□",
  "square-dashed": "⬚",
  star: "★",
  table: "▦",
  "text-height": "T",
  trash: "⌫",
  "triangle-alert": "△",
  unlink: "⊘",
  unlock: "□",
  upload: "⤒",
  users: "◎",
  video: "▶",
};

const row = (
  icon: string | undefined,
  title: string,
  note: string | undefined,
  active: boolean,
  run: () => void,
): HTMLElement => {
  const el = make("button", active ? "mar-overlay-row mar-overlay-row-active" : "mar-overlay-row");
  el.setAttribute("type", "button");
  const glyph = icon ? GLYPHS[icon] : undefined;
  if (glyph) {
    const mark = make("span", "mar-overlay-row-icon", glyph);
    mark.setAttribute("aria-hidden", "true");
    el.appendChild(mark);
  }
  el.appendChild(make("span", "mar-overlay-row-title", title));
  if (note) el.appendChild(make("span", "mar-overlay-row-note", note));
  el.addEventListener("mousedown", (e) => e.preventDefault());
  el.addEventListener("click", run);
  return el;
};

const slashMenu = (overlay: SlashMenuOverlay, el: HTMLElement): (() => void) => {
  el.setAttribute("role", "listbox");
  const draw = (): void => {
    const { state } = overlay.props;
    el.hidden = state.loading || !state.items.length;
    el.replaceChildren(
      ...state.items.map((item, index) => {
        const entry = row(item.icon, item.title, item.description, index === state.selectedIndex, () => overlay.on.select(index));
        entry.addEventListener("mouseenter", () => {
          if (overlay.props.state.selectedIndex !== index) overlay.on["update:selectedIndex"](index);
        });
        return entry;
      }),
    );
    el.querySelector(".mar-overlay-row-active")?.scrollIntoView?.({ block: "nearest" });
  };
  draw();
  return overlay.props.subscribe(draw);
};

const blockMenu = (overlay: BlockMenuOverlay, el: HTMLElement): (() => void) => {
  el.setAttribute("role", "menu");
  el.tabIndex = -1;
  const { options } = overlay.props;
  let expanded = -1;
  let cursor = 0;
  let closed = false;
  const done = (): void => {
    if (closed) return;
    closed = true;
    overlay.on.close();
  };
  const rows = (): HTMLElement[] => Array.from(el.querySelectorAll<HTMLElement>(".mar-overlay-row"));
  const mark = (): void =>
    rows().forEach((entry, index) => {
      entry.classList.toggle("mar-overlay-row-cursor", index === cursor);
      if (index === cursor) entry.scrollIntoView?.({ block: "nearest" });
    });
  const draw = (): void => {
    el.replaceChildren(
      ...options.flatMap((option, index) => {
        const entry = row(option.icon, option.title, option.description, expanded === index, () => {
          if (option.choices || option.input) {
            expanded = expanded === index ? -1 : index;
            draw();
            return;
          }
          option.run?.(el.getBoundingClientRect());
          done();
        });
        if (expanded !== index) return [entry];
        const sub = make("div", "mar-overlay-sub");
        if (option.choices) {
          sub.append(
            ...option.choices.map((choice) =>
              row(choice.icon, choice.title, choice.description, choice.active === true, () => {
                choice.run();
                done();
              }),
            ),
          );
          return [entry, sub];
        }
        const field = option.input;
        if (!field) return [entry];
        const input = make("input", "mar-overlay-input") as HTMLInputElement;
        input.value = field.value;
        input.placeholder = field.placeholder ?? "";
        input.addEventListener("keydown", (e) => {
          if (e.key !== "Enter") return;
          e.stopPropagation();
          void field.apply(input.value);
          done();
        });
        sub.appendChild(input);
        queueMicrotask(() => input.focus());
        return [entry, sub];
      }),
    );
    cursor = Math.min(cursor, rows().length - 1);
    mark();
  };
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      done();
      return;
    }
    if (e.target !== el) return;
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step && e.key !== "Enter") return;
    e.preventDefault();
    e.stopPropagation();
    const all = rows();
    if (step) {
      cursor = (cursor + step + all.length) % all.length;
      mark();
      return;
    }
    all[cursor]?.click();
    if (!closed) el.focus({ preventScroll: true });
  });
  const outside = (e: Event): void => {
    if (e.target instanceof Node && el.contains(e.target)) return;
    done();
  };
  document.addEventListener("pointerdown", outside, true);
  draw();
  queueMicrotask(() => {
    if (!closed) el.focus({ preventScroll: true });
  });
  return () => document.removeEventListener("pointerdown", outside, true);
};

export const createOverlays = (target: () => OverlayTarget): Overlays<EditorOverlay> =>
  createOverlayHost<EditorOverlay>(
    target,
    {
      slashMenu: slashMenu as OverlayBody<EditorOverlay>,
      blockMenu: blockMenu as OverlayBody<EditorOverlay>,
      mentionCard: mentionCardBody as OverlayBody<EditorOverlay>,
    },
    (overlay) => (overlay.type === "tooltip" ? overlay.props.text : null),
  );
