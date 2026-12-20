import { registerPluginKinds } from "../model/schema";
import { registerBlockSpec } from "../serialize/domSpec";
import type { SlashCommandSpec } from "../engine/config";
import type { MarBlockPlugin } from "./types";
import standardPlugin from "./standard";

export * from "./types";
export { blockSettings, findSetting, kindsWithSetting, settingDefaults } from "../model/schema";

export type MarBlockPluginSource = MarBlockPlugin | (() => Promise<{ default: MarBlockPlugin }>);

const registered = new Map<string, MarBlockPlugin>([[standardPlugin.name, standardPlugin]]);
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
  registerPluginKinds(plugin);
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
