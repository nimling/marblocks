import { canonicalKind } from "../../model/schema";
import { markRaw, type Component } from "vue";

export interface BlockViewDef {
  type: string;
  component: Component;
}

export type BlockPartType = "icon" | "checkbox";

export interface BlockPartDef {
  type: BlockPartType;
  component: Component;
}

const views = new Map<string, BlockViewDef>();
const parts = new Map<BlockPartType, BlockPartDef>();

export const registerBlockView = (def: BlockViewDef): void => {
  views.set(canonicalKind(def.type), { ...def, component: markRaw(def.component) });
};

export const resolveBlockView = (type: string): BlockViewDef | undefined =>
  views.get(canonicalKind(type));

export const hasBlockView = (type: string): boolean => views.has(canonicalKind(type));

export const registerBlockPart = (def: BlockPartDef): void => {
  parts.set(def.type, { ...def, component: markRaw(def.component) });
};

export const resolveBlockPart = (type: BlockPartType): BlockPartDef | undefined =>
  parts.get(type);
