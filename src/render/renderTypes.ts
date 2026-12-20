import type { BlockId, MarBlock } from "../model/types";
import type { ReaderEngine } from "../reader/engine";
import { isTextKind } from "../model/schema";
import { childIds } from "../model/tree";

export type RenderAttrs = Record<string, string | number | boolean | undefined>;

export type RenderEvents = Partial<
  Record<"click" | "mousedown" | "mouseenter" | "mouseleave" | "change" | "input", (e: Event) => void>
>;

export interface RenderElement {
  type: "element";
  tag: string;
  key?: string | number;
  attrs?: RenderAttrs;
  on?: RenderEvents;
  children?: RenderChild[];
}

export interface RenderText {
  type: "text";
  key: string;
  block: MarBlock;
  headingNumber?: string;
}

export interface RenderTree {
  type: "tree";
  key?: string;
  ids: BlockId[];
  engine?: ReaderEngine;
}

export interface RenderBlock {
  type: "block";
  key: string;
  block: MarBlock;
}

export interface RenderView {
  type: "view";
  key: string;
  kind: string;
  block: MarBlock;
  props: Record<string, unknown>;
}

export interface RenderIcon {
  type: "icon";
  key?: string;
  icon: string;
  attrs: RenderAttrs;
}

export interface RenderCheckbox {
  type: "checkbox";
  key?: string;
  checked: boolean;
  disabled: boolean;
  attrs: RenderAttrs;
  update: (value: boolean) => void;
}

export type RenderNode =
  | RenderElement
  | RenderText
  | RenderTree
  | RenderBlock
  | RenderView
  | RenderIcon
  | RenderCheckbox;

export type RenderChild = RenderNode | string | null;

export interface RenderState {
  headingNumber?: string;
  active: number;
  setActive: (index: number) => void;
  hasView: (kind: string) => boolean;
}

export const el = (
  tag: string,
  attrs: RenderAttrs = {},
  children: RenderChild[] = [],
  on?: RenderEvents,
  key?: string | number,
): RenderElement => ({ type: "element", tag, attrs, children, on, key });

export const preventDefault = (e: Event): void => e.preventDefault();

export const icon = (name: string, attrs: RenderAttrs = {}): RenderIcon => ({ type: "icon", icon: name, attrs });

export const iconFallback = (node: RenderIcon): RenderElement =>
  el("span", { class: "mar-be-icon", "data-icon": node.icon, "aria-hidden": "true", ...node.attrs });

export const checkboxFallback = (node: RenderCheckbox): RenderElement =>
  el(
    "input",
    { ...node.attrs, type: "checkbox", disabled: node.disabled, checked: node.checked },
    [],
    { change: (e: Event) => node.update((e.target as HTMLInputElement).checked) },
  );

export const styleObject = (style: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const rule of style.split(";")) {
    const at = rule.indexOf(":");
    if (at < 0) continue;
    const name = rule.slice(0, at).trim();
    const value = rule.slice(at + 1).trim();
    if (!name || !value) continue;
    out[name.startsWith("--") ? name : name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
  }
  return out;
};

export const blockChildren = (block: MarBlock): RenderNode =>
  isTextKind(block.kind)
    ? { type: "text", key: block.id, block }
    : { type: "tree", ids: childIds(block) };
