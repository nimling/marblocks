import type {
  BlockMenuOverlay,
  EditorOverlay,
  MentionCardOverlay,
  OverlayAnchor,
  OverlayAnchorRect,
  SlashMenuOverlay,
} from "../engine/config";
import { overlayAnchor } from "./dom";

export type OverlayTarget = string | HTMLElement | null | undefined;

export interface Overlays {
  open: (overlay: EditorOverlay) => void;
  close: (id: string) => void;
  destroy: () => void;
}

interface Held {
  el: HTMLElement;
  stop: () => void;
}

const make = (tag: string, className: string, text?: string): HTMLElement => {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

const rectOf = (anchor: OverlayAnchor): OverlayAnchorRect | null => {
  if (anchor instanceof HTMLElement) return anchor.getBoundingClientRect();
  return typeof anchor === "function" ? anchor() : anchor;
};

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

const mentionCard = (overlay: MentionCardOverlay, el: HTMLElement): (() => void) => {
  const { props } = overlay;
  if (props.image) {
    const image = make("img", "mar-overlay-card-image") as HTMLImageElement;
    image.src = props.image;
    image.alt = "";
    el.appendChild(image);
  }
  const body = make("div", "mar-overlay-card-body");
  if (props.type) body.appendChild(make("span", "mar-overlay-card-type", props.type));
  body.appendChild(make("span", "mar-overlay-card-title", props.title));
  if (props.description) body.appendChild(make("span", "mar-overlay-card-note", props.description));
  el.appendChild(body);
  const tools = make("div", "mar-overlay-card-tools");
  if (props.onDragStart) {
    const grip = make("button", "mar-overlay-card-btn", "⠿");
    grip.setAttribute("type", "button");
    grip.title = "Drag to move";
    grip.addEventListener("pointerdown", props.onDragStart);
    tools.appendChild(grip);
  }
  const more = make("button", "mar-overlay-card-btn", "⋮");
  more.setAttribute("type", "button");
  more.title = "Options";
  more.addEventListener("click", (e) => {
    e.stopPropagation();
    props.onMore(more);
  });
  tools.appendChild(more);
  el.appendChild(tools);
  if (props.clickable) {
    el.classList.add("mar-overlay-card-clickable");
    body.addEventListener("click", props.onNavigate);
  }
  el.addEventListener("mouseenter", props.onEnter);
  el.addEventListener("mouseleave", props.onLeave);
  return () => {};
};

export const createOverlays = (target: () => OverlayTarget): Overlays => {
  const held = new Map<string, Held>();

  const close = (id: string): void => {
    const found = held.get(id);
    if (!found) return;
    held.delete(id);
    found.stop();
    found.el.remove();
  };

  const targetEl = (): HTMLElement | null => {
    const to = target();
    if (!to) return null;
    return typeof to === "string" ? document.querySelector<HTMLElement>(to) : to;
  };

  const open = (overlay: EditorOverlay): void => {
    close(overlay.id);
    if (typeof document === "undefined") return;
    const { side, align = "center", offset = 4 } = overlay.placement;
    const el = make("div", `mar-overlay mar-overlay-${overlay.type}`);
    el.setAttribute("contenteditable", "false");
    el.setAttribute("data-overlay", overlay.id);
    el.setAttribute("data-side", side);
    el.setAttribute("data-align", align);
    el.style.setProperty("--mar-overlay-offset", `${offset}px`);

    const to = targetEl();
    const source = overlay.anchor;
    const inside = !to && source instanceof HTMLElement;
    let stopPlace = (): void => {};
    if (inside) {
      const anchor = source.classList.contains("mar-block-overlay-anchor")
        ? source
        : overlayAnchor(source, overlay.id, source.getBoundingClientRect());
      const rect = anchor.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom;
      if (side === "bottom" && below < 192 && rect.top > below) el.setAttribute("data-side", "top");
      if (side === "top" && rect.top < 192 && below > rect.top) el.setAttribute("data-side", "bottom");
      anchor.appendChild(el);
      if (anchor !== source) {
        const owned = anchor;
        stopPlace = () => owned.remove();
      }
    } else {
      el.classList.add("mar-overlay-fixed");
      const place = (): void => {
        const rect = rectOf(source);
        if (!rect) return;
        const box = el.getBoundingClientRect();
        const below = window.innerHeight - rect.bottom;
        const up = side === "top" ? rect.top > box.height + offset || rect.top > below : below < box.height + offset && rect.top > below;
        const left =
          side === "left"
            ? rect.left - box.width - offset
            : side === "right"
              ? rect.right + offset
              : align === "start"
                ? rect.left
                : align === "end"
                  ? rect.right - box.width
                  : rect.left + rect.width / 2 - box.width / 2;
        const top =
          side === "left" || side === "right"
            ? rect.top + rect.height / 2 - box.height / 2
            : up
              ? rect.top - box.height - offset
              : rect.bottom + offset;
        el.style.left = `${Math.max(4, Math.min(left, window.innerWidth - box.width - 4))}px`;
        el.style.top = `${Math.max(4, top)}px`;
      };
      (to ?? document.body).appendChild(el);
      window.addEventListener("scroll", place, true);
      window.addEventListener("resize", place);
      queueMicrotask(place);
      stopPlace = () => {
        window.removeEventListener("scroll", place, true);
        window.removeEventListener("resize", place);
      };
    }

    let stopBody = (): void => {};
    if (overlay.type === "tooltip") el.textContent = overlay.props.text;
    else if (overlay.type === "slashMenu") stopBody = slashMenu(overlay, el);
    else if (overlay.type === "blockMenu") stopBody = blockMenu(overlay, el);
    else stopBody = mentionCard(overlay, el);

    held.set(overlay.id, {
      el,
      stop: () => {
        stopBody();
        stopPlace();
      },
    });
  };

  return {
    open,
    close,
    destroy: () => {
      for (const id of Array.from(held.keys())) close(id);
    },
  };
};
