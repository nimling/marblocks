import type { BlockDef } from "../model/schema";
import type { BlockSpec } from "../serialize/domSpec";
import type { SlashCommandSpec } from "../engine/config";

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
  /** Slash menu entries of the kinds, offered by the editor. */
  slash?: SlashCommandSpec[];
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
