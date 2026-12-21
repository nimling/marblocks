import type { BlockDef } from "../model/schema";
import type { MarBlock } from "../model/types";
import type { BlockSpec } from "../serialize/domSpec";
import type { EditorConfig, SlashCommand, SlashCommandSpec } from "../engine/config";
import type { ReaderConfig } from "../reader/config";
import type { DrawEnv, DrawKit } from "../render/blocks";
import type { RenderNode, RenderState, RenderTree } from "../render/renderTypes";
import type { BlockMenuHook } from "../interaction/blockOptions";
import type { MarkdownHooks } from "../formats/markdownHooks";
import type { EmailKit, EmailWriter } from "../formats/emailHooks";

export type BlockSettingType = "text" | "number" | "boolean" | "choice" | "list" | "url" | "json";

export interface BlockSettingChoice {
  value: string;
  label?: string;
  icon?: string;
  description?: string;
}

/**
 * One setting a block carries, declared by the plugin that owns the block. The reader, the editor, a format and a host read it and treat it as they see fit.
 */
export interface BlockSettingDef {
  /** The key of the value. */
  name: string;
  type: BlockSettingType;
  default?: unknown;
  label?: string;
  description?: string;
  choices?: (string | BlockSettingChoice)[];
  min?: number;
  max?: number;
  step?: number;
  /** Where the value lives on the block: `options` by default, `attr` for styling kept in `block.attr`, `block` for a field the block itself has. */
  store?: "options" | "attr" | "block";
  /** What kind of setting it is: how the block looks, how it is read or edited, or what it holds. */
  group?: "styling" | "render" | "behaviour" | "content";
  /** The class names of a block, or its css custom properties. A drawing sets them on the element of the block. */
  role?: "class" | "variables";
}

export interface MarBlockPlugin {
  /** A name for the plugin, unique among the registered ones. */
  name: string;
  /** The block kinds the plugin adds. A `flow` kind is allowed wherever the base flow blocks are. */
  blocks: Record<string, BlockDef & { flow?: boolean }>;
  /** The settings every block of the plugin carries: its styling and its render options. */
  shared?: BlockSettingDef[];
  /** The HTML form of each kind, which every drawing entry draws and the HTML reader reads back. */
  html?: BlockSpec[];
  /** Kinds a text format writes as a fence named after the kind. */
  fenced?: string[];
  /** Slash menu entries of the kinds, offered by the editor. An entry with a `run` brings its own action, one with a `kind` is put in as that kind. `group` names the section of the menu it sits in. */
  slash?: ((SlashCommandSpec | SlashCommand) & { group?: string })[];
  /** The drawing of each kind, which every drawing entry calls. The plugin imports no shared render code: the entry hands its own helpers to this function, so one copy of them and of the host data they read is used whichever bundle loaded the plugin. */
  draw?: (kit: DrawKit) => Record<string, BlockDraw>;
  /** Kinds that can be read as a link, and how. */
  readAs?: Record<string, BlockReadAs>;
  /** Kinds that no registered view draws, which the reader draws with the shared drawing when its config allows it, such as weather when a resolver is set. */
  readerDraws?: Record<string, (config: ReaderConfig) => boolean>;
  /** What a registered view of a kind is given from the host's config. */
  viewOptions?: Record<string, BlockViewOptions>;
  /** How the kinds are written in an email, which the email format picks up when it learns the plugin. */
  email?: (kit: EmailKit) => Record<string, EmailWriter>;
  /** How the kinds are read from and written to Markdown, which the Markdown format picks up when it learns the plugin. */
  markdown?: MarkdownHooks;
  /** The block menu of the kinds. */
  menu?: BlockMenuHook[];
  /** The options a media asset sets on a kind that is not the default `src`. */
  mediaOptions?: Record<string, (asset: { id: string; url: string; name: string; mimeType?: string }) => Record<string, unknown>>;
}

export const classSetting: BlockSettingDef = {
  name: "class",
  type: "text",
  store: "attr",
  group: "styling",
  role: "class",
  label: "Classes",
  description: "Css class names added to the element of the block",
};

export const variablesSetting: BlockSettingDef = {
  name: "variables",
  type: "json",
  store: "attr",
  group: "styling",
  role: "variables",
  label: "Variables",
  description: "Css custom properties set on the element of the block",
};

export const stylingSettings: BlockSettingDef[] = [classSetting, variablesSetting];

export const readonlyDisplaySetting: BlockSettingDef = {
  name: "readonlyDisplay",
  type: "choice",
  group: "render",
  choices: ["link", "block", "icon", "hidden"],
  label: "Read as",
  description: "How the block is drawn when it is read: as a link or as the full block",
};

/** How much of the column a picture, a video or an image grid takes. Left out, all of it. */
export const sizeSetting: BlockSettingDef = {
  name: "size",
  type: "choice",
  group: "render",
  choices: ["small", "medium", "full"],
  label: "Size",
  description: "How much of the column the media takes: a third, two thirds or all of it",
};

/** The shape of the frame, a ratio of width to height such as `16:9`. Left out, the media keeps its own shape. */
export const aspectSetting: BlockSettingDef = {
  name: "aspect",
  type: "text",
  group: "render",
  label: "Aspect",
  description: "The shape of the frame as width to height, such as 16:9",
};

/** The region of the picture the frame shows, `{ x, y, width, height }` as fractions of the picture, width and height from 0.05 to 1. It is drawn in a frame with a shape, from `aspect` or a height. */
export const frameSetting: BlockSettingDef = {
  name: "frame",
  type: "json",
  group: "render",
  label: "Frame",
  description: "The region of the picture the frame shows, as fractions of it",
};

/** The framing settings a picture, a video and an image grid carry. */
export const framingSettings: BlockSettingDef[] = [sizeSetting, aspectSetting, frameSetting];

/** How the media fills its frame: `cover` crops it to fill the frame, `contain` fits all of it inside. */
export const objectFitSetting: BlockSettingDef = {
  name: "objectFit",
  type: "choice",
  group: "render",
  choices: ["cover", "contain"],
  label: "Fit",
  description: "Whether the media fills its frame, cropped, or fits inside it whole",
};

/** What a plugin draws one block with. `children` is the tree of the block's own blocks for a kind that holds blocks, and null for one that does not. A null result lets the base draw the bare element of the kind. */
export interface BlockDrawArgs {
  env: DrawEnv;
  block: MarBlock;
  state: RenderState;
  children: RenderTree | null;
}

export type BlockDraw = (args: BlockDrawArgs) => RenderNode | null;

/** How a kind reads as a link when `readonlyDisplay` is not `block`: its icon, label and link, and whether it has a source to show as a block. */
export interface BlockReadAs {
  meta: (block: MarBlock) => { icon: string; label: string; href: string };
  hasSource: (block: MarBlock) => boolean;
}

/** The options a registered view of a kind is handed from the host's config. */
export type BlockViewOptions = (config: EditorConfig) => Record<string, unknown>;

/** The plugin's Svelte views, which the Svelte entries register through `loadBlockViews`. */
export interface MarBlockSvelteViews {
  name: string;
  views: Record<string, () => Promise<{ default: unknown }>>;
}
