import { createContext, type Context, createElement, useContext, useState, type ComponentType, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { BlockId, MarBlock } from "@/model/types";
import type { ReaderEngine } from "@/reader/engine";
import {
  blockChildren,
  checkboxFallback,
  iconFallback,
  styleObject,
  type RenderAttrs,
  type RenderChild,
  type RenderEvents,
  type RenderNode,
  type RenderState,
  type RenderTree,
} from "@/render/renderTypes";
import { hasBlockView, resolveBlockPart, resolveBlockView } from "./registry";

const ATTR_NAMES: Record<string, string> = {
  class: "className",
  contenteditable: "contentEditable",
  spellcheck: "spellCheck",
};

const EVENT_NAMES: Record<string, string> = {
  click: "onClick",
  mousedown: "onMouseDown",
  mouseenter: "onMouseEnter",
  mouseleave: "onMouseLeave",
  change: "onChange",
  input: "onInput",
};

export const elementProps = (attrs: RenderAttrs = {}, on: RenderEvents = {}): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined) continue;
    if (name === "style") out.style = styleObject(String(value));
    else out[ATTR_NAMES[name] ?? name] = value;
  }
  if ("contentEditable" in out) out.suppressContentEditableWarning = true;
  for (const [name, fn] of Object.entries(on)) out[EVENT_NAMES[name] ?? name] = fn;
  return out;
};

export const mountIcon = (host: HTMLElement, icon: string): (() => void) => {
  const part = resolveBlockPart("icon");
  if (!part) return () => {};
  const root = createRoot(host);
  root.render(createElement(part.component, { icon }));
  return () => queueMicrotask(() => root.unmount());
};

const BLOCK_CHILDREN_CONTEXT = Symbol.for("marblocks.blockChildrenContext");
const shared = globalThis as unknown as Record<symbol, Context<ReactNode> | undefined>;
const BlockChildrenContext = (shared[BLOCK_CHILDREN_CONTEXT] ??= createContext<ReactNode>(null));

export const useBlockChildren = (): ReactNode => useContext(BlockChildrenContext);

export interface ReactDrawing<E extends ReaderEngine> {
  node: (engine: E, block: MarBlock, state: RenderState) => RenderNode;
  blocks: (engine: E, ids: BlockId[]) => { block: MarBlock; headingNumber: string | undefined }[];
  Text: ComponentType<{ engine: E; block: MarBlock; headingNumber?: string }>;
  nested: (engine: E, node: RenderTree) => E;
}

/** The block node and block tree components of one drawing, editor or reader, which draw each other. */
export const createDrawing = <E extends ReaderEngine>(drawing: ReactDrawing<E>) => {
  const toNode = (engine: E, node: RenderChild, index: number): ReactNode => {
    if (node === null || typeof node === "string") return node;
    const key = ("key" in node ? node.key : undefined) ?? index;
    switch (node.type) {
      case "element": {
        const children = (node.children ?? []).map((child, i) => toNode(engine, child, i));
        const props = { key, ...elementProps(node.attrs, node.on) };
        return children.length ? createElement(node.tag, props, children) : createElement(node.tag, props);
      }
      case "text":
        return createElement(drawing.Text, { key, block: node.block, engine, headingNumber: node.headingNumber });
      case "tree":
        return createElement(BlockTree, { key, ids: node.ids, engine: drawing.nested(engine, node) });
      case "block":
        return createElement(BlockNode, { key, block: node.block, engine });
      case "view": {
        const view = resolveBlockView(node.kind);
        if (!view) return null;
        return createElement(
          BlockChildrenContext.Provider,
          { key, value: toNode(engine, blockChildren(node.block), 0) },
          createElement(view.component, node.props),
        );
      }
      case "icon": {
        const part = resolveBlockPart("icon");
        if (!part) return toNode(engine, iconFallback(node), index);
        const { style, ...rest } = node.attrs;
        return createElement(part.component, {
          key,
          icon: node.icon,
          ...rest,
          ...(style === undefined ? {} : { style: styleObject(String(style)) }),
        });
      }
      case "checkbox": {
        const part = resolveBlockPart("checkbox");
        if (!part) return toNode(engine, { ...checkboxFallback(node), key }, index);
        return createElement(part.component, {
          key,
          ...elementProps(node.attrs),
          disabled: node.disabled,
          checked: node.checked,
          onChange: node.update,
        });
      }
    }
  };

  const BlockNode = ({
    engine,
    block,
    headingNumber,
  }: {
    engine: E;
    block: MarBlock;
    headingNumber?: string;
  }): ReactNode => {
    const [active, setActive] = useState(0);
    return toNode(engine, drawing.node(engine, block, { headingNumber, active, setActive, hasView: hasBlockView }), 0);
  };

  const BlockTree = ({ engine, ids }: { engine: E; ids: BlockId[] }): ReactNode =>
    drawing.blocks(engine, ids).map(({ block, headingNumber }) =>
      createElement(BlockNode, { key: block.id, block, engine, headingNumber }),
    );

  return { BlockNode, BlockTree };
};
