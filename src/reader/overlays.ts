import { createOverlayHost, make, type OverlayBody, type OverlayTarget, type Overlays } from "../render/overlayHost";
import type { MentionCardOverlay, ReaderOverlay } from "./config";

/** The card a mention or a link opens on hover. The tools it draws are the ones its props carry. */
export const mentionCardBody: OverlayBody<MentionCardOverlay> = (overlay, el) => {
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
  const { onMore } = props;
  if (onMore) {
    const more = make("button", "mar-overlay-card-btn", "⋮");
    more.setAttribute("type", "button");
    more.title = "Options";
    more.addEventListener("click", (e) => {
      e.stopPropagation();
      onMore(more);
    });
    tools.appendChild(more);
  }
  if (tools.childElementCount) el.appendChild(tools);
  if (props.clickable) {
    el.classList.add("mar-overlay-card-clickable");
    body.addEventListener("click", props.onNavigate);
  }
  el.addEventListener("mouseenter", props.onEnter);
  el.addEventListener("mouseleave", props.onLeave);
  return () => {};
};

export const createReaderOverlays = (target: () => OverlayTarget): Overlays<ReaderOverlay> =>
  createOverlayHost<ReaderOverlay>(
    target,
    { mentionCard: mentionCardBody as OverlayBody<ReaderOverlay> },
    (overlay) => (overlay.type === "tooltip" ? overlay.props.text : null),
  );
