import type { MarBlock } from "../../model/types";
import type { MarkdownHooks, MarkdownKindWriter } from "../../formats/markdownHooks";

const LINK_SOURCE: Record<string, readonly string[]> = {
  video: ["src"],
  audio: ["src"],
  pdf: ["src"],
  file: ["url"],
  bookmark: ["url"],
  linkPreview: ["url"],
  embed: ["url", "src"],
};

/** The plain Markdown of a media block is a link to its source, or nothing special when it has none. */
const linkWriter = (kind: string): MarkdownKindWriter => ({
  standard: (block: MarBlock, kit) => {
    const key = (LINK_SOURCE[kind] ?? []).find((name) => kit.option(block, name));
    if (!key) return null;
    const href = kit.option(block, key);
    return `[${kit.option(block, "name") || kit.option(block, "title") || href}](${href})`;
  },
});

export const mediaMarkdown: MarkdownHooks = {
  write: Object.fromEntries(Object.keys(LINK_SOURCE).map((kind) => [kind, linkWriter(kind)])),
};
