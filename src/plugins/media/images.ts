/** One picture of an image grid: its source and, for a picture framed on its own, the region it shows. */
export interface GridImage {
  src: string;
  frame?: unknown;
}

/** A picture of an image grid, written as its source or as `{ src, frame }`. */
export const gridImage = (entry: unknown): GridImage => {
  if (typeof entry === "string") return { src: entry };
  if (!entry || typeof entry !== "object") return { src: "" };
  const { src, frame } = entry as Record<string, unknown>;
  return { src: typeof src === "string" ? src : "", ...(frame ? { frame } : {}) };
};
