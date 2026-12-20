import { stopHostData } from "../engine/hostData";
import { mentionDeclared } from "../render/inline";
import { overlayAnchor } from "../render/overlayHost";
import type { OverlayAnchorRect } from "./config";
import type { ReaderEngine } from "./engine";

const CARD_ID = "be-mention-card";

interface MentionData {
  id: string;
  type: string;
  href: string;
  label: string;
  icon: string;
  preview: string;
  image: string;
}

const elementAnchor = (el: HTMLElement, e: MouseEvent): OverlayAnchorRect => {
  const inner = (e.target as HTMLElement | null)?.closest?.("img") ?? null;
  const target = inner && el.contains(inner) ? inner : el;
  const rects = Array.from(target.getClientRects());
  const hit = rects.find((r) => e.clientY >= r.top && e.clientY <= r.bottom);
  const rect = hit ?? target.getBoundingClientRect();
  if (rect.height > 48) {
    return { left: e.clientX, top: e.clientY, right: e.clientX, bottom: e.clientY, width: 0, height: 0 };
  }
  return { left: e.clientX, top: rect.top, right: e.clientX, bottom: rect.bottom, width: 0, height: rect.height };
};

const mentionAt = (e: Event): HTMLElement | null =>
  (e.target as HTMLElement | null)?.closest?.('[data-type="mention"]') ?? null;

const imageAt = (e: Event): HTMLElement | null => {
  const img = (e.target as HTMLElement | null)?.closest?.('img[data-type="inline-image"]');
  if (!(img instanceof HTMLElement)) return null;
  return img.closest(".mar-be-text") ? img : null;
};

const linkAt = (e: Event): HTMLElement | null => {
  const a = (e.target as HTMLElement | null)?.closest?.("a");
  if (!a || a.closest('[data-type="mention"]') || !a.closest(".mar-be-text")) return null;
  if (a.querySelector('img[data-type="inline-image"]')) return null;
  const href = a.getAttribute("href") ?? "";
  return !href || href.startsWith("#") ? null : a;
};

const dataOf = (el: HTMLElement): MentionData => ({
  id: el.getAttribute("data-id") ?? "",
  type: el.getAttribute("data-mtype") ?? "",
  href: el.getAttribute("data-href") ?? "",
  label: el.getAttribute("data-label") ?? "",
  icon: el.getAttribute("data-icon") || "at",
  preview: el.getAttribute("data-preview") ?? "",
  image: el.getAttribute("data-image") ?? "",
});

/** What a reader does with the surface it draws on: a click opens a mention, a hover opens its card or the preview of a link. */
export const createReaderSurface = (engine: ReaderEngine) => {
  let bound: HTMLElement | null = null;
  let closeTimer: number | null = null;
  let cardEl: HTMLElement | null = null;
  let cardId = "";
  let cardSeq = 0;

  const close = (): void => {
    if (cardId) engine.config.onCloseOverlay?.(cardId);
    cardId = "";
    cardEl = null;
  };
  const cancelClose = (): void => {
    if (closeTimer === null) return;
    clearTimeout(closeTimer);
    closeTimer = null;
  };
  const scheduleClose = (): void => {
    cancelClose();
    closeTimer = window.setTimeout(close, 140);
  };

  const navigate = (d: MentionData): void => {
    if (!d.href) return;
    if (d.id) engine.config.onOpenMention?.({ id: d.id, type: d.type, href: d.href });
    else if (typeof window !== "undefined") window.open(d.href, "_blank", "noopener");
  };

  const open = (el: HTMLElement, d: MentionData, anchorRect: OverlayAnchorRect): void => {
    if (cardEl !== el) {
      if (cardId) engine.config.onCloseOverlay?.(cardId);
      cardSeq += 1;
      cardId = `${CARD_ID}-${cardSeq}`;
    }
    cardEl = el;
    engine.config.onOpenOverlay?.({
      id: cardId,
      type: "mentionCard",
      anchor: bound ? overlayAnchor(bound, CARD_ID, anchorRect) : anchorRect,
      placement: { side: "top", align: "start", offset: 8 },
      backdrop: "none",
      props: {
        image: d.image,
        title: d.label,
        description: d.preview,
        type: d.type,
        icon: d.icon,
        clickable: !!d.href,
        onEnter: cancelClose,
        onLeave: scheduleClose,
        onNavigate: () => {
          close();
          navigate(d);
        },
      },
    });
  };

  const openLink = (el: HTMLElement, anchorRect: OverlayAnchorRect): void => {
    const href = el.getAttribute("href") ?? el.closest("a")?.getAttribute("href") ?? "";
    const base: MentionData = { id: "", type: "Link", href, label: href, icon: "link", preview: "", image: "" };
    open(el, base, anchorRect);
    const resolve = engine.config.resolveLinkPreview;
    if (!resolve) return;
    void resolve(href).then((p) => {
      if (cardEl !== el) return;
      open(
        el,
        {
          ...base,
          label: String(p.title ?? href),
          preview: String(p.description ?? ""),
          image: String(p.imageUrl ?? ""),
          type: String(p.siteName ?? p.provider ?? "Link"),
        },
        anchorRect,
      );
    });
  };

  const onClick = (e: MouseEvent): void => {
    const el = mentionAt(e);
    if (!el) return;
    close();
    const data = dataOf(el);
    if (!mentionDeclared(data.type, engine.config.mentionTypes)) return;
    navigate(data);
  };

  const onOver = (e: MouseEvent): void => {
    const mention = mentionAt(e);
    if (mention) {
      const d = dataOf(mention);
      if (!d.preview && !d.image) return;
      cancelClose();
      if (mention === cardEl) return;
      const inert = !mentionDeclared(d.type, engine.config.mentionTypes);
      open(mention, inert ? { ...d, href: "" } : d, elementAnchor(mention, e));
      return;
    }
    const target = imageAt(e) ?? linkAt(e);
    if (!target) return;
    cancelClose();
    if (target === cardEl) return;
    openLink(target, elementAnchor(target, e));
  };

  const onOut = (e: MouseEvent): void => {
    if (!mentionAt(e) && !linkAt(e) && !imageAt(e)) return;
    scheduleClose();
  };

  const unbind = (): void => {
    bound?.removeEventListener("click", onClick);
    bound?.removeEventListener("mouseover", onOver);
    bound?.removeEventListener("mouseout", onOut);
    bound = null;
  };

  return {
    bind: (surface: HTMLElement | null): void => {
      if (!surface || surface === bound) return;
      unbind();
      bound = surface;
      surface.addEventListener("click", onClick);
      surface.addEventListener("mouseover", onOver);
      surface.addEventListener("mouseout", onOut);
    },
    destroy: (): void => {
      unbind();
      cancelClose();
      close();
      stopHostData(engine);
    },
  };
};
