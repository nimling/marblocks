import { canonicalKind } from "../../../model/schema";
import type { Component } from "svelte";

export interface BlockEditViewDef {
  type: string;
  component: Component<any>;
}

const views = new Map<string, BlockEditViewDef>();

export const registerBlockEditView = (def: BlockEditViewDef): void => {
  views.set(canonicalKind(def.type), def);
};

export const resolveBlockEditView = (type: string): BlockEditViewDef | undefined => views.get(canonicalKind(type));

export const hasBlockEditView = (type: string): boolean => views.has(canonicalKind(type));
