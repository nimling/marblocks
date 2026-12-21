import type { MarMediaFrame } from "../types/media.types";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const percent = (fraction: number): string => `${Number((fraction * 100).toFixed(4))}%`;

/** The css `aspect-ratio` of a ratio written `16:9`, `1.91:1`, `16/9` or `1.5`, empty when it names no shape. */
export const aspectRatio = (value: unknown): string => {
  const [width = 0, height] = String(value ?? "").split(/[:/]/).map((part) => Number(part.trim()));
  if (height === undefined) return width > 0 ? String(width) : "";
  return width > 0 && height > 0 ? `${width} / ${height}` : "";
};

/** A region held inside the picture the way a crop holds it: width and height from 0.05 to 1, and x and y keeping the region inside. Null when the value is no region. */
export const mediaFrame = (value: unknown): MarMediaFrame | null => {
  if (!value || typeof value !== "object") return null;
  const { x, y, width, height } = value as Record<string, unknown>;
  const parts = [x, y, width, height];
  if (!parts.every((part) => typeof part === "number" && Number.isFinite(part))) return null;
  const w = clamp(width as number, 0.05, 1);
  const h = clamp(height as number, 0.05, 1);
  return { x: clamp(x as number, 0, 1 - w), y: clamp(y as number, 0, 1 - h), width: w, height: h };
};

/** How a picture or a video sits in its frame, from the framing settings of its block. */
export interface MediaFraming {
  /** The class of the block that sets how much of the column it takes, empty at full size. */
  sizeClass: string;
  /** The style of the frame: the shape its aspect gives it. */
  box: string;
  /** The region the frame shows, held inside the picture. Null when the block sets none, or when the frame has no shape of its own to show it in. */
  region: MarMediaFrame | null;
  /** The style of the picture or the video: how it fills the frame and, with a region, the region it shows. */
  media: string;
}

/**
 * The framing of a picture or a video: its `size`, the `aspect` of its frame, its `objectFit` and the `frame` it shows. A region is drawn the way components-nimtech's `MarImage` draws its `frame`: the media is sized to the frame divided by the region and moved by the region's edge, so it needs a frame with a shape, an aspect or a height, or `shaped` from the caller.
 */
export const mediaFraming = (
  options: Record<string, unknown>,
  frame: unknown = options.frame,
  shaped = false,
): MediaFraming => {
  const size = String(options.size ?? "");
  const box = aspectRatio(options.aspect);
  const region = shaped || box || Number(options.height) > 0 ? mediaFrame(frame) : null;
  const fit = typeof options.objectFit === "string" ? options.objectFit : "";
  const placed = region
    ? `width:${percent(1 / region.width)};height:${percent(1 / region.height)};max-width:none;transform:translate(${percent(-region.x)}, ${percent(-region.y)})`
    : "";
  return {
    sizeClass: size === "small" || size === "medium" ? `mar-be-media-${size}` : "",
    box: box ? `aspect-ratio:${box}` : "",
    region,
    media: [fit ? `object-fit:${fit}` : "", placed].filter(Boolean).join(";"),
  };
};
