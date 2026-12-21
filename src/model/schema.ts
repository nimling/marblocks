import type {
  BlockCategory,
  BlockContent,
  BlockId,
  ContentShape,
  Delta,
  EditMode,
  MarBlock,
  MarDocument,
  ReadMode,
} from "./types";
import type { MarMediaAsset, MarMediaKind } from "../types/media.types";
import { generateBlockId } from "./ids";
import { defaultText, isSlot } from "./tree";
import { standardPlugin } from "../plugins/standard";
import type { BlockSettingDef, MarBlockPlugin } from "../plugins/types";

export interface SchemaSpec {
  kind: string;
  /** The plugin that owns the kind. */
  plugin: string;
  /** The settings of the kind itself, not the ones every block of its plugin carries. */
  settings: BlockSettingDef[];
  category: BlockCategory;
  contentShape: ContentShape;
  text: boolean;
  defaults: Record<string, unknown>;
  edit: EditMode;
  read: ReadMode;
  childKinds: string[] | "*" | "flow";
  scaffold: string[];
  role?: BlockRole;
  dropWhenEmpty: boolean;
  wrapWith?: string;
  templateRoot: boolean;
}

/** What a kind is for the editor and the reader beyond its shape: a block that holds flow blocks (`nest`), the columns of a column list, one column, a section the reader can step through, or a page break. */
export type BlockRole = "nest" | "columns" | "column" | "section" | "pageBreak";

const ANY = "*" as const;

/** The kinds allowed wherever the flow blocks are: the ones a plugin marks `flow`. */
const FLOW_CHILDREN: string[] = [];

export type BlockDef = {
  category: BlockCategory;
  contentShape: ContentShape;
  text?: boolean;
  /** The settings of the block kind, with the value each starts as. */
  settings?: BlockSettingDef[];
  edit?: EditMode;
  read?: ReadMode;
  /** The kinds the block holds: a list, any (`*`), or the flow blocks (`flow`). */
  childKinds?: string[] | "*" | "flow";
  scaffold?: string[];
  role?: BlockRole;
  /** A block of the kind with no blocks left in it is removed when the document is fitted. */
  dropWhenEmpty?: boolean;
  /** A block dropped into this kind that it does not accept is wrapped in a block of this kind. */
  wrapWith?: string;
  /** The kind a template document is made of at its root. */
  templateRoot?: boolean;
};

const storedInOptions = (setting: BlockSettingDef): boolean => (setting.store ?? "options") === "options";

export const settingDefaults = (settings: BlockSettingDef[]): Record<string, unknown> =>
  Object.fromEntries(
    settings.filter((setting) => storedInOptions(setting) && "default" in setting).map((setting) => [setting.name, setting.default]),
  );

/** The kinds renamed when the word Block was dropped from their names. A document, a format or a host that still names the old kind reads it as the new one. */
const KIND_ALIASES = new Map<string, string>([
  ["codeBlock", "code"],
  ["titleBlock", "title"],
  ["pageBlock", "page"],
  ["linkPreview", "bookmark"],
]);

/** The current name of a kind: the name it has now when it was renamed, the name itself otherwise. */
export const canonicalKind = (kind: string): string => KIND_ALIASES.get(kind) ?? kind;

export const schema: Record<string, SchemaSpec> = {};

const shared = new Map<string, BlockSettingDef[]>();

const define = (kind: string, def: BlockDef, plugin: string): void => {
  schema[kind] = {
    kind,
    plugin,
    settings: def.settings ?? [],
    category: def.category,
    contentShape: def.contentShape,
    text: def.text === true,
    defaults: settingDefaults(def.settings ?? []),
    edit: def.edit ?? "open",
    read: def.read ?? "document",
    childKinds: def.childKinds === undefined || typeof def.childKinds === "string" ? (def.childKinds ?? ANY) : def.childKinds.map(canonicalKind),
    scaffold: (def.scaffold ?? []).map(canonicalKind),
    role: def.role,
    dropWhenEmpty: def.dropWhenEmpty === true,
    wrapWith: def.wrapWith === undefined ? undefined : canonicalKind(def.wrapWith),
    templateRoot: def.templateRoot === true,
  };
  for (const [old, current] of KIND_ALIASES) {
    if (current !== kind) continue;
    Object.defineProperty(schema, old, { get: () => schema[kind], enumerable: false, configurable: true });
  }
};

/** Adds the block kinds of a plugin to the schema, with the settings every block of the plugin carries. A `flow` kind is allowed wherever the flow blocks are. */
const mediaOptionsOf = new Map<string, NonNullable<MarBlockPlugin["mediaOptions"]>[string]>();

export const registerPluginKinds = (plugin: MarBlockPlugin): void => {
  shared.set(plugin.name, plugin.shared ?? []);
  for (const [kind, options] of Object.entries(plugin.mediaOptions ?? {})) mediaOptionsOf.set(kind, options);
  for (const [named, def] of Object.entries(plugin.blocks)) {
    const kind = canonicalKind(named);
    define(kind, def, plugin.name);
    if (def.flow && !FLOW_CHILDREN.includes(kind)) FLOW_CHILDREN.push(kind);
  }
};

registerPluginKinds(standardPlugin);

/** Every setting a block of the kind carries: those its plugin declares for all its blocks, then its own. */
export const blockSettings = (kind: string): BlockSettingDef[] => {
  const spec = schema[kind];
  if (!spec) return [];
  return [...(shared.get(spec.plugin) ?? []), ...spec.settings];
};

export const findSetting = (kind: string, find: (setting: BlockSettingDef) => boolean): BlockSettingDef | undefined =>
  blockSettings(kind).find(find);

/** The kinds that declare a setting by name, such as `readonlyDisplay`. */
export const kindsWithSetting = (name: string): string[] =>
  Object.keys(schema).filter((kind) => blockSettings(kind).some((setting) => setting.name === name));

export const rootChildKinds = FLOW_CHILDREN;

export const categoryOf = (kind: string): BlockCategory =>
  schema[kind]?.category ?? "data";

export const contentShapeOf = (block: string | MarBlock): ContentShape => {
  const shape =
    schema[typeof block === "string" ? block : block.kind]?.contentShape ?? "delta";
  if (shape !== "either" || typeof block === "string") return shape;
  return isSlot(block) ? "slot" : "delta";
};

export const isLayout = (kind: string): boolean => categoryOf(kind) === "layout";
export const isData = (kind: string): boolean => categoryOf(kind) === "data";
export const isShape = (kind: string): boolean => categoryOf(kind) === "shape";
export const isTextKind = (kind: string): boolean => schema[kind]?.text === true;

export const ARTICLE_TEASER_LIMIT: Record<string, number | undefined> = {
  short: 120,
  long: 300,
  full: undefined,
};

export const defaultOptions = (kind: string): Record<string, unknown> => ({
  ...(schema[kind]?.defaults ?? {}),
});

export const accepts = (parentKind: string | null, childKind: string): boolean => {
  const declared = parentKind ? schema[parentKind]?.childKinds : "flow";
  if (!declared) return false;
  if (declared === ANY || childKind === "guarded") return true;
  return (declared === "flow" ? FLOW_CHILDREN : declared).includes(canonicalKind(childKind));
};

export const emptyContent = (kind: string): BlockContent => {
  const shape = contentShapeOf(kind);
  if (shape === "none") return null;
  if (shape === "slot") return { blocks: [] };
  return [];
};

const isBlockIds = (content?: Delta | BlockId[]): content is BlockId[] =>
  Array.isArray(content) && typeof content[0] === "string";


export const makeBlock = (
  rawKind: string,
  options: Record<string, unknown> = {},
  content?: Delta | BlockId[],
): MarBlock => {
  const kind = canonicalKind(rawKind);
  const spec = schema[kind];
  const shape = spec?.contentShape ?? "delta";
  let blockContent: BlockContent;
  if (shape === "none") blockContent = null;
  else if (shape === "slot" || (shape === "either" && isBlockIds(content)))
    blockContent = { blocks: (content as BlockId[] | undefined) ?? [] };
  else blockContent = (content as Delta | undefined) ?? [];
  return {
    id: generateBlockId(),
    type: categoryOf(kind),
    kind,
    content: blockContent,
    options: { ...(spec?.defaults ?? {}), ...options },
    attr: {},
    edit: spec?.edit ?? "open",
    read: spec?.read ?? "document",
    inherits: true,
    ...defaultText,
  };
};

export const getMediaOptions = (
  kind: MarMediaKind,
  asset: MarMediaAsset,
): Record<string, unknown> => {
  return mediaOptionsOf.get(kind)?.(asset) ?? { src: asset.url };
};

export const makeDocument = (
  root: BlockId[] = [],
  blocks: Record<BlockId, MarBlock> = {},
): MarDocument => ({
  id: "",
  type: "document",
  width: "",
  frontmatter: [],
  page: {
    numbering: { from: 1, format: "n", position: "footer-center", skipFirst: true },
    break: { mode: "auto", avoidOrphans: true, beforeKinds: [] },
  },
  root,
  blocks,
});
