import type { BlockId, Delta, MarBlock, MarDocument } from "../model/types";
import type { MarBlockLinkPreview } from "../types/marBlockEditor.types";

export interface EmailContext {
  width: number;
  previews: Record<string, MarBlockLinkPreview>;
}

/** What a block plugin's email writer is handed for one block. */
export interface EmailWriteArgs {
  doc: MarDocument;
  block: MarBlock;
  ctx: EmailContext;
  /** Whether the block is the last of its parent, written without the space after it. */
  tight: boolean;
}

export type EmailWriter = (args: EmailWriteArgs) => string;

/** The helpers and colours the email format writes with, handed to a plugin so it carries no copy of the format. */
export interface EmailKit {
  TEXT: string;
  MUTED: string;
  BORDER: string;
  PANEL: string;
  SURFACE: string;
  LINK: string;
  FONT: string;
  escapeText: (text: string) => string;
  escapeAttr: (text: string) => string;
  option: (block: MarBlock, key: string) => string;
  numberOption: (block: MarBlock, key: string) => number;
  listOption: (block: MarBlock, key: string) => unknown[];
  deltaOf: (block: MarBlock) => Delta;
  deltaText: (delta: Delta) => string;
  hostOf: (url: string) => string;
  childIds: (block: MarBlock | null | undefined) => BlockId[];
  teaserLimit: Record<string, number | undefined>;
  shell: (inner: string, style: string) => string;
  panel: (inner: string, bg: string, border: string, radius?: string, bordered?: boolean) => string;
  kindLabel: (label: string, color: string) => string;
  linkPanel: (kind: string, label: string, href: string, sub: string) => string;
  textPanel: (kind: string, lines: string[]) => string;
  bulletPanel: (kind: string, title: string, items: string[]) => string;
  captionOf: (block: MarBlock) => string;
  /** The email of every block inside a block. */
  children: (doc: MarDocument, block: MarBlock, ctx: EmailContext) => string;
  /** The email of one block. */
  blockOf: (doc: MarDocument, id: BlockId, ctx: EmailContext) => string;
  /** The email of a block's text as a paragraph. */
  paragraph: (doc: MarDocument, block: MarBlock, tight: boolean) => string;
  contentShapeOf: (block: MarBlock) => string;
}
