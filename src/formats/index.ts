import type { MarBlock, MarDocument } from "../model/types";
import { blockPlugins, onBlockPlugin, type MarBlockPlugin } from "../plugins";

/** A document format a host registers: how a document is read from text and written to text. JSON is native and is not one. */
export interface MarFormat<Options = Record<string, unknown>> {
  /** The content type name, such as `markdown`, which a `contentType` prop and `getContent` name. Unique among the registered formats. */
  name: string;
  label?: string;
  extension?: string;
  mime?: string;
  read?: (text: string, options?: Options) => MarDocument;
  write?: (doc: MarDocument, options?: Options) => string;
  /** The blocks of a text, fitted into a container of that kind, as a document of just those blocks. Pasted text is read through it. */
  readBlocks?: (text: string, into?: string) => MarDocument;
  /** The text of a run inside one block, for a partial copy. */
  writeRange?: (block: MarBlock, from: number, to: number) => string;
  /** Called with every block plugin that is registered, before and after the format, so the format knows the kinds. */
  blockPlugin?: (plugin: MarBlockPlugin) => void;
}

export type MarFormatSource = MarFormat | (() => Promise<{ default: MarFormat }>);

const registered = new Map<string, MarFormat>();

export const registerFormat = (format: MarFormat): void => {
  registered.set(format.name, format);
  for (const plugin of blockPlugins()) format.blockPlugin?.(plugin);
};

onBlockPlugin((plugin) => {
  for (const format of registered.values()) format.blockPlugin?.(plugin);
});

/** Registers formats given as objects or as lazy imports. Await it before a document that is read in one of them is given to an engine. */
export const loadFormats = async (sources: MarFormatSource[]): Promise<void> => {
  const formats = await Promise.all(
    sources.map(async (source) => (typeof source === "function" ? (await source()).default : source)),
  );
  for (const format of formats) registerFormat(format);
};

export const getFormat = (name: string): MarFormat | undefined => registered.get(name);

export const hasFormat = (name: string): boolean => registered.has(name);

export const formatNames = (): string[] => [...registered.keys()];

type FormatAction = "read" | "write" | "readBlocks" | "writeRange";

export const requireFormat = <A extends FormatAction>(name: string, action: A): NonNullable<MarFormat[A]> => {
  const found = registered.get(name)?.[action];
  if (!found) {
    throw new Error(
      `No "${name}" format is registered that can ${action}. Register it first: loadFormats([() => import("@nimling/marblocks/formats/${name}")]).`,
    );
  }
  return found as NonNullable<MarFormat[A]>;
};
