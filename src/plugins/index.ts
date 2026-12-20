import { registerBlockKind, type BlockDef } from "../model/schema";
import { registerBlockSpec, type BlockSpec } from "../serialize/domSpec";
import { MARKDOWN_FENCED_BLOCKS } from "../serialize/markdown";
import type { SlashCommandSpec } from "../engine/config";

export interface MarBlockPlugin {
  /** A name for the plugin, unique among the registered ones. */
  name: string;
  /** The block kinds the plugin adds. A `flow` kind is allowed wherever the base flow blocks are. */
  blocks: Record<string, BlockDef & { flow?: boolean }>;
  /** The HTML form of each kind, which every drawing entry draws and the HTML reader reads back. */
  html?: BlockSpec[];
  /** Kinds written in the custom Markdown form, as a fence named after the kind. */
  fenced?: string[];
  /** Slash menu entries of the kinds, offered by the editor. */
  slash?: SlashCommandSpec[];
}

export type MarBlockPluginSource = MarBlockPlugin | (() => Promise<{ default: MarBlockPlugin }>);

const registered = new Map<string, MarBlockPlugin>();
const slash: SlashCommandSpec[] = [];

export const registerBlockPlugin = (plugin: MarBlockPlugin): void => {
  if (registered.has(plugin.name)) return;
  registered.set(plugin.name, plugin);
  for (const [kind, def] of Object.entries(plugin.blocks)) registerBlockKind(kind, def, def.flow === true);
  for (const spec of plugin.html ?? []) registerBlockSpec(spec);
  for (const kind of plugin.fenced ?? []) MARKDOWN_FENCED_BLOCKS.add(kind);
  slash.push(...(plugin.slash ?? []));
};

/** Registers plugins given as modules or as lazy imports. Await it before a document that holds their blocks is read. */
export const loadBlockPlugins = async (sources: MarBlockPluginSource[]): Promise<void> => {
  const plugins = await Promise.all(
    sources.map(async (source) => (typeof source === "function" ? (await source()).default : source)),
  );
  for (const plugin of plugins) registerBlockPlugin(plugin);
};

export const hasBlockPlugin = (name: string): boolean => registered.has(name);

export const pluginSlashCommands = (): SlashCommandSpec[] => slash;
