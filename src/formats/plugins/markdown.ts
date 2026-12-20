import type { MarFormat } from "../index";
import { registerBlockPlugin } from "../../plugins";
import {
  MARKDOWN_FENCED_BLOCKS,
  marBlockRangeToMarkdown,
  marBlocksFromMarkdown,
  marDocumentFromMarkdown,
  marDocumentToMarkdown,
  type MarkdownReadOptions,
  type MarkdownWriteOptions,
} from "../markdown";

export * from "../markdown";

export const markdownFormat: MarFormat<MarkdownReadOptions & MarkdownWriteOptions> = {
  name: "markdown",
  label: "Markdown",
  extension: "md",
  mime: "text/markdown",
  read: marDocumentFromMarkdown,
  write: marDocumentToMarkdown,
  readBlocks: (text, into) => marBlocksFromMarkdown(text, into),
  writeRange: marBlockRangeToMarkdown,
  blockPlugin: (plugin) => {
    registerBlockPlugin(plugin);
    for (const kind of plugin.fenced ?? []) MARKDOWN_FENCED_BLOCKS.add(kind);
  },
};

export default markdownFormat;
