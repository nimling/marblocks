import type { OverlayAnchor, OverlayAnchorRect } from "../reader/config";

export interface PlacedOverlay {
  id: string;
  type: string;
  anchor: OverlayAnchor;
  placement: { side: "top" | "bottom" | "left" | "right"; align?: "start" | "center" | "end"; offset?: number };
}

export type OverlayTarget = string | HTMLElement | null | undefined;

export interface Overlays<T extends PlacedOverlay> {
  open: (overlay: T) => void;
  close: (id: string) => void;
  destroy: () => void;
}

/** Draws the body of one overlay into its element and returns what stops it. */
export type OverlayBody<T extends PlacedOverlay> = (overlay: T, el: HTMLElement) => () => void;

interface Held {
  el: HTMLElement;
  stop: () => void;
}

export const make = (tag: string, className: string, text?: string): HTMLElement => {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

const rectOf = (anchor: OverlayAnchor): OverlayAnchorRect | null => {
  if (anchor instanceof HTMLElement) return anchor.getBoundingClientRect();
  return typeof anchor === "function" ? anchor() : anchor;
};

/** An element inside the frame of the document that an overlay anchors to, placed over a rect. */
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

/** The built in overlay host: places an overlay on its anchor, inside the document or in a target the host names, and hands its body to the drawing for its type. */
export const createOverlayHost = <T extends PlacedOverlay>(
  target: () => OverlayTarget,
  bodies: Record<string, OverlayBody<T>>,
  text: (overlay: T) => string | null,
): Overlays<T> => {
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

  const open = (overlay: T): void => {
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

    const label = text(overlay);
    let stopBody = (): void => {};
    if (label !== null) el.textContent = label;
    else stopBody = bodies[overlay.type]?.(overlay, el) ?? stopBody;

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
