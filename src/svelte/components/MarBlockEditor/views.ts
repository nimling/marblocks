import type { Component } from "svelte";

export interface BlockEditViewDef {
  type: string;
  component: Component<any>;
}

const views = new Map<string, BlockEditViewDef>();

export const registerBlockEditView = (def: BlockEditViewDef): void => {
  views.set(def.type, def);
};

export const resolveBlockEditView = (type: string): BlockEditViewDef | undefined => views.get(type);

export const hasBlockEditView = (type: string): boolean => views.has(type);
