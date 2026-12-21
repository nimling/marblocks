import { canonicalKind } from "../model/schema";
import type { BlockPartType } from "../render/views/parts";

export type { BlockPartType } from "../render/views/parts";

export interface ElementView {
  el: Node;
  update?: (props: Record<string, unknown>) => void;
  destroy?: () => void;
}

export interface BlockViewDef {
  type: string;
  mount: (props: Record<string, unknown>, children: HTMLElement) => ElementView;
}

export interface BlockPartDef {
  type: BlockPartType;
  mount: (props: Record<string, unknown>) => ElementView;
}

const views = new Map<string, BlockViewDef>();
const parts = new Map<BlockPartType, BlockPartDef>();

export const registerBlockView = (def: BlockViewDef): void => {
  views.set(canonicalKind(def.type), def);
};

export const resolveBlockView = (type: string): BlockViewDef | undefined => views.get(canonicalKind(type));

export const hasBlockView = (type: string): boolean => views.has(canonicalKind(type));

export const registerBlockPart = (def: BlockPartDef): void => {
  parts.set(def.type, def);
};

export const resolveBlockPart = (type: BlockPartType): BlockPartDef | undefined => parts.get(type);
