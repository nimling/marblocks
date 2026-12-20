import type { BlockId, Delta, MarBlock, MarDocument } from "../model/types";

export type MarkdownFenceStyle = "colon" | "backtick";

/** What a plugin's Markdown writer is handed, so it imports no code of the format and writes with the format's own helpers. */
export interface MarkdownWriteKit {
  doc: MarDocument;
  fence: MarkdownFenceStyle;
  /** The value of an option as text, empty when it is not set. */
  option: (block: MarBlock, key: string) => string;
  /** The ids of the blocks inside a block. */
  childIds: (block: MarBlock) => BlockId[];
  /** The Markdown of the blocks inside a block, joined by a blank line. */
  children: (block: MarBlock, depth?: number) => string;
  /** The Markdown of the block's own text. */
  inline: (block: MarBlock) => string;
  /** A fence named `name` with an info text and a body, long enough to hold any fence inside the body. */
  wrap: (name: string, info: string, body: string) => string;
  /** The fence a kind gets by default: its options as JSON, then its text or its blocks. */
  fenced: (block: MarBlock) => string;
  /** The depth of the block in lists. */
  depth: number;
}

/** What a plugin's Markdown reader is handed. */
export interface MarkdownReadKit {
  /** The blocks of a Markdown text, put in the document being read. */
  parse: (md: string) => BlockId[];
  /** The inline content of a text. */
  inline: (md: string) => Delta;
  /** An object from the JSON of an info text, empty when it is not an object. */
  json: (text: string) => Record<string, unknown>;
  /** Puts a block in the document being read and returns its id. */
  put: (block: MarBlock) => BlockId;
  /** The closing of a fence a line opens, or null when the line opens none. */
  fenceClosing: (line: string) => RegExp | null;
  makeBlock: (kind: string, options?: Record<string, unknown>, content?: BlockId[] | Delta) => MarBlock;
}

export interface MarkdownFenceInput {
  /** The word after the fence mark. */
  name: string;
  /** The rest of the line, trimmed. */
  info: string;
  /** The character of the fence, a colon, a backtick or a tilde. */
  mark: string;
  /** The text between the fences. */
  inner: string;
}

/** The three forms a kind is written in. A writer that returns null leaves the kind to the base. */
export interface MarkdownKindWriter {
  /** The default form. */
  natural?: (block: MarBlock, kit: MarkdownWriteKit) => string | null;
  /** The plain Markdown form. */
  standard?: (block: MarBlock, kit: MarkdownWriteKit) => string | null;
  /** The fenced form. */
  custom?: (block: MarBlock, kit: MarkdownWriteKit) => string | null;
}

export interface MarkdownHooks {
  /** Writers by kind. */
  write?: Record<string, MarkdownKindWriter>;
  /** Reads a fence the plugin knows by name into a block, or null when the fence is not its own. */
  fence?: (input: MarkdownFenceInput, kit: MarkdownReadKit) => MarBlock | null;
  /** The kind and options a quote that opens with `[!variant]` becomes, or null to leave it a quote. The blocks inside the quote are its children. */
  alert?: (variant: string) => { kind: string; options: Record<string, unknown> } | null;
}
