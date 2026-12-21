import { canonicalKind } from "../../../../model/schema";
import type { Component } from "svelte";

type ViewModule = { default: Component<any> };

export interface BlockViewDef {
  type: string;
  component?: Component<any>;
  loader?: () => Promise<ViewModule>;
}

export type BlockPartType = "icon" | "checkbox";

export interface BlockPartDef {
  type: BlockPartType;
  component: Component<any>;
}

const loaders: Record<string, () => Promise<ViewModule>> = {
  html: () => import("./HtmlView.svelte"),
  image: () => import("./ImageView.svelte"),
};

const loaded = new Map<string, Component<any>>();
const parts = new Map<BlockPartType, BlockPartDef>();

export const registerBlockView = (named: BlockViewDef): void => {
  const def = { ...named, type: canonicalKind(named.type) };
  loaded.delete(def.type);
  if (def.component) loaded.set(def.type, def.component);
  const { component, loader } = def;
  if (loader) loaders[def.type] = loader;
  else if (component) loaders[def.type] = async () => ({ default: component });
};

/** The Svelte views a block plugin ships, by kind. */
export interface BlockViewsSource {
  name: string;
  views: Record<string, () => Promise<{ default: unknown }>>;
}

/** Registers the views of a block plugin. The standard views are built in, every other kind's view comes from its plugin. */
export const registerBlockViews = (source: BlockViewsSource): void => {
  for (const [type, loader] of Object.entries(source.views)) registerBlockView({ type, loader: loader as () => Promise<ViewModule> });
};

/** Registers views given as modules or as lazy imports, such as `() => import("@nimling/marblocks/plugins/containers/svelte")`. */
export const loadBlockViews = async (sources: (BlockViewsSource | (() => Promise<{ default: BlockViewsSource }>))[]): Promise<void> => {
  const loaded = await Promise.all(sources.map(async (source) => (typeof source === "function" ? (await source()).default : source)));
  for (const source of loaded) registerBlockViews(source);
};

export const hasBlockView = (kind: string): boolean => canonicalKind(kind) in loaders;

export const loadedBlockView = (kind: string): Component<any> | undefined => loaded.get(canonicalKind(kind));

export const loadBlockView = async (named: string): Promise<Component<any> | undefined> => {
  const kind = canonicalKind(named);
  const cached = loaded.get(kind);
  if (cached) return cached;
  const loader = loaders[kind];
  if (!loader) return undefined;
  const view = (await loader()).default;
  loaded.set(kind, view);
  return view;
};

export const registerBlockPart = (def: BlockPartDef): void => {
  parts.set(def.type, def);
};

export const resolveBlockPart = (type: BlockPartType): BlockPartDef | undefined => parts.get(type);
