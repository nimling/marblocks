import { registerPluginKinds } from "../model/schema";
import { registerBlockSpec } from "../serialize/domSpec";
import type { SlashCommand, SlashCommandSpec } from "../engine/config";
import type { BlockMenuHook } from "../interaction/blockOptions";
import type { ReaderConfig } from "../reader/config";
import type { BlockReadAs, BlockViewOptions, MarBlockPlugin } from "./types";
import standardPlugin from "./standard";

export * from "./types";
export { blockSettings, findSetting, kindsWithSetting, settingDefaults } from "../model/schema";

export type MarBlockPluginSource = MarBlockPlugin | (() => Promise<{ default: MarBlockPlugin }>);

export type PluginSlashEntry = (SlashCommandSpec | SlashCommand) & { group?: string };

const registered = new Map<string, MarBlockPlugin>([[standardPlugin.name, standardPlugin]]);
const slash: PluginSlashEntry[] = [];
const listeners: ((plugin: MarBlockPlugin) => void)[] = [];
const drawFactories: NonNullable<MarBlockPlugin["draw"]>[] = [];
const readings = new Map<string, BlockReadAs>();
const readerDraws = new Map<string, (config: ReaderConfig) => boolean>();
const viewOptions = new Map<string, BlockViewOptions>();
const menus: BlockMenuHook[] = [];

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
  if (plugin.draw) drawFactories.push(plugin.draw);
  for (const [kind, reading] of Object.entries(plugin.readAs ?? {})) readings.set(kind, reading);
  for (const [kind, options] of Object.entries(plugin.viewOptions ?? {})) viewOptions.set(kind, options);
  for (const [kind, when] of Object.entries(plugin.readerDraws ?? {})) readerDraws.set(kind, when);
  menus.push(...(plugin.menu ?? []));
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

export const pluginSlashCommands = (): PluginSlashEntry[] => slash;

/** The drawing functions of the loaded plugins, each to be called once with the entry's draw kit. */
export const pluginDrawFactories = (): NonNullable<MarBlockPlugin["draw"]>[] => drawFactories;

export const blockReadAs = (kind: string): BlockReadAs | undefined => readings.get(kind);

/** Whether the reader draws a kind with the shared drawing for this config, when no view draws it. */
export const readerDrawsKind = (kind: string, config: ReaderConfig): boolean => readerDraws.get(kind)?.(config) ?? false;

export const blockViewOptions = (kind: string): BlockViewOptions | undefined => viewOptions.get(kind);

export const pluginMenus = (): BlockMenuHook[] => menus;
