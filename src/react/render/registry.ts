import { canonicalKind } from "../../model/schema";
import type { ComponentType } from "react";

export interface BlockViewDef {
  type: string;
  component: ComponentType<any>;
}

export type BlockPartType = "icon" | "checkbox";

export interface BlockPartDef {
  type: BlockPartType;
  component: ComponentType<any>;
}

const views = new Map<string, BlockViewDef>();
const parts = new Map<BlockPartType, BlockPartDef>();

export const registerBlockView = (def: BlockViewDef): void => {
  views.set(canonicalKind(def.type), def);
};

export const resolveBlockView = (type: string): BlockViewDef | undefined =>
  views.get(canonicalKind(type));

export const hasBlockView = (type: string): boolean => views.has(canonicalKind(type));

export const registerBlockPart = (def: BlockPartDef): void => {
  parts.set(def.type, def);
};

export const resolveBlockPart = (type: BlockPartType): BlockPartDef | undefined =>
  parts.get(type);
