import { registerBlockKind, type BlockDef } from "../model/schema";
import { registerBlockSpec, type BlockSpec } from "../serialize/domSpec";
import type { SlashCommandSpec } from "../engine/config";

export interface MarBlockPlugin {
  /** A name for the plugin, unique among the registered ones. */
  name: string;
  /** The block kinds the plugin adds. A `flow` kind is allowed wherever the base flow blocks are. */
  blocks: Record<string, BlockDef & { flow?: boolean }>;
  /** The HTML form of each kind, which every drawing entry draws and the HTML reader reads back. */
  html?: BlockSpec[];
  /** Kinds a text format writes as a fence named after the kind. */
  fenced?: string[];
  /** Slash menu entries of the kinds, offered by the editor. */
  slash?: SlashCommandSpec[];
}

export type MarBlockPluginSource = MarBlockPlugin | (() => Promise<{ default: MarBlockPlugin }>);

const registered = new Map<string, MarBlockPlugin>();
const slash: SlashCommandSpec[] = [];
const listeners: ((plugin: MarBlockPlugin) => void)[] = [];

/** Calls a listener with each block plugin registered after this, so a format keeps its own copy of the kinds in step. */
export const onBlockPlugin = (listener: (plugin: MarBlockPlugin) => void): void => {
  listeners.push(listener);
};

export const blockPlugins = (): MarBlockPlugin[] => [...registered.values()];

export const registerBlockPlugin = (plugin: MarBlockPlugin): void => {
  if (registered.has(plugin.name)) return;
  registered.set(plugin.name, plugin);
  for (const [kind, def] of Object.entries(plugin.blocks)) registerBlockKind(kind, def, def.flow === true);
  for (const spec of plugin.html ?? []) registerBlockSpec(spec);
  slash.push(...(plugin.slash ?? []));
  for (const listener of listeners) listener(plugin);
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
