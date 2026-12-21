export type MarMediaKind = "image" | "video" | "audio" | "pdf" | "file";

export type MarMediaAsset = {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  size?: number;
  createdAt?: string;
  updatedAt?: string;
};

/** The region of a picture a frame shows, as fractions of the picture: the left and top edge, and the width and height from 0.05 to 1. It is the shape components-nimtech's `MarImageFrame` has, so a frame moves between them unchanged. */
export type MarMediaFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};
