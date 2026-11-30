import type { Component } from "svelte";

type ViewModule = { default: Component<any> };

export interface BlockViewDef {
  type: string;
  component?: Component<any>;
  loader?: () => Promise<ViewModule>;
}

export type BlockPartType = "icon" | "checkbox" | "propertyTable";

export interface BlockPartDef {
  type: BlockPartType;
  component: Component<any>;
}

const loaders: Record<string, () => Promise<ViewModule>> = {
  callout: () => import("./CalloutView.svelte"),
  toggle: () => import("./ToggleView.svelte"),
  section: () => import("./SectionView.svelte"),
  feature: () => import("./FeatureView.svelte"),
  actions: () => import("./ActionsView.svelte"),
  tabs: () => import("./TabsView.svelte"),
  codeGroup: () => import("./CodeGroupView.svelte"),
  component: () => import("./ComponentView.svelte"),
  break: () => import("./BreakView.svelte"),
  template: () => import("./TemplateView.svelte"),
  html: () => import("./HtmlView.svelte"),
  image: () => import("./ImageView.svelte"),
  imageGrid: () => import("./ImageGridView.svelte"),
  tableOfContents: () => import("./TableOfContentsView.svelte"),
  ratingInput: () => import("./RatingInputView.svelte"),
  poll: () => import("./PollView.svelte"),
  countdown: () => import("./CountdownView.svelte"),
  meetingNotes: () => import("./RecorderView.svelte"),
};

const loaded = new Map<string, Component<any>>();
const parts = new Map<BlockPartType, BlockPartDef>();

export const registerBlockView = (def: BlockViewDef): void => {
  loaded.delete(def.type);
  if (def.component) loaded.set(def.type, def.component);
  const { component, loader } = def;
  if (loader) loaders[def.type] = loader;
  else if (component) loaders[def.type] = async () => ({ default: component });
};

export const hasBlockView = (kind: string): boolean => kind in loaders;

export const loadedBlockView = (kind: string): Component<any> | undefined => loaded.get(kind);

export const loadBlockView = async (kind: string): Promise<Component<any> | undefined> => {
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
