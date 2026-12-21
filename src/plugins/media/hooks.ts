import type { MarBlock } from "../../model/types";
import type { BlockReadAs, BlockViewOptions } from "../types";

const text = (block: MarBlock, key: string): string => String(block.options[key] ?? "");

const reading = (
  icon: string,
  fallback: string,
  label: (block: MarBlock) => string,
  href: (block: MarBlock) => string,
  hasSource: (block: MarBlock) => boolean,
): BlockReadAs => ({
  meta: (block) => ({ icon, label: label(block) || fallback, href: href(block) }),
  hasSource,
});

const named = (block: MarBlock): string => text(block, "name");
const source = (key: string) => (block: MarBlock): boolean => !!block.options[key];

/** How the media kinds read as a link: icon, label, link, and whether there is a source to show as a block. */
export const mediaReadAs: Record<string, BlockReadAs> = {
  audio: reading("music", "Audio", named, (b) => text(b, "src"), source("src")),
  video: reading("video", "Video", named, (b) => text(b, "src"), source("src")),
  pdf: reading("file", "PDF", named, (b) => text(b, "src"), source("src")),
  file: reading("file", "File", named, (b) => text(b, "url"), (b) => !!b.options.assetId || !!b.options.url),
  bookmark: reading("globe", "Link", (b) => text(b, "title") || text(b, "url"), (b) => text(b, "url"), source("url")),
  linkPreview: reading("globe", "Link", (b) => text(b, "url"), (b) => text(b, "url"), source("url")),
  embed: reading("code", "Embed", (b) => text(b, "url"), (b) => text(b, "url"), source("url")),
};

const requestMedia: BlockViewOptions = (c) => ({ requestMedia: c.requestMedia });

/** What the registered views of the media kinds are given from the host's config. */
export const mediaViewOptions: Record<string, BlockViewOptions> = {
  file: (c) => ({ onOpen: (id: string) => c.openAsset?.(id), requestMedia: c.requestMedia }),
  bookmark: (c) => ({ resolve: c.resolveLinkPreview }),
  linkPreview: (c) => ({ resolve: c.resolveLinkPreview }),
  meetingNotes: (c) => ({ socketUrl: c.audioSocketUrl, createSocket: c.createAudioSocket, onOpenRecording: c.onOpenRecording }),
  video: requestMedia,
  audio: requestMedia,
  pdf: requestMedia,
  imageGrid: requestMedia,
};

/** The options a media asset sets on the kinds that keep more than a `src`. */
export const mediaAssetOptions: Record<string, (asset: { id: string; url: string; name: string; mimeType?: string }) => Record<string, unknown>> = {
  file: (asset) => ({ assetId: asset.id, url: asset.url, name: asset.name, mimeType: asset.mimeType }),
  pdf: (asset) => ({ src: asset.url, name: asset.name }),
};
