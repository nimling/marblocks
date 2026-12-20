import type { MarBlockPlugin } from "../types";

export const mediaSlash: NonNullable<MarBlockPlugin["slash"]> = [
  { title: "Image grid", kind: "imageGrid", icon: "images", description: "Gallery of images in a grid", keywords: ["image", "grid", "gallery", "photos"] },
  { title: "Video", kind: "video", media: true, icon: "video", description: "Embed a video", keywords: ["video", "movie"] },
  { title: "Audio", kind: "audio", media: true, icon: "music", description: "Embed audio", keywords: ["audio", "sound"] },
  { title: "PDF", kind: "pdf", media: true, icon: "file-pdf", description: "Embed a PDF", keywords: ["pdf", "document"] },
  { title: "Bookmark", kind: "bookmark", icon: "bookmark", description: "Link preview card", keywords: ["link", "bookmark"] },
  { title: "Embed", kind: "embed", icon: "code", description: "Embed an iframe", keywords: ["iframe", "embed"] },
  { title: "Meeting notes", kind: "meetingNotes", icon: "mic", description: "Record and transcribe", keywords: ["record", "audio", "transcribe"] },
  { title: "Map", kind: "map", icon: "map-pin", description: "Embed a location map", keywords: ["map", "location", "place", "address"] },
];
