import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import type { BlockId, MarBlock } from "@/model/types";
import type { BlockEngine } from "@/engine/BlockEngine";
import {
  blockChildren,
  checkboxFallback,
  iconFallback,
  renderBlockNode,
  renderBlockTree,
  styleObject,
  type RenderAttrs,
  type RenderChild,
  type RenderEvents,
} from "@/render/renderNode";
import { blockEditTextAttrs, createBlockEditText } from "@/render/editText";
import { blockTag } from "@/render/nodeProps";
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

const mountIcon = (host: HTMLElement, icon: string): (() => void) => {
  const part = resolveBlockPart("icon");
  if (!part) return () => {};
  const root = createRoot(host);
  root.render(createElement(part.component, { icon }));
  return () => queueMicrotask(() => root.unmount());
};

const BlockChildrenContext = createContext<ReactNode>(null);

export const useBlockChildren = (): ReactNode => useContext(BlockChildrenContext);

export const BlockEditText = ({
  engine,
  block,
  headingNumber,
}: {
  engine: BlockEngine;
  block: MarBlock;
  headingNumber?: string;
}): ReactNode => {
  const el = useRef<HTMLElement | null>(null);
  const text = useMemo(() => createBlockEditText(engine, mountIcon), [engine]);
  useLayoutEffect(() => {
    text.update(el.current, block);
  });
  useEffect(() => () => text.destroy(), [text]);
  return createElement(blockTag(block), {
    ref: el,
    ...elementProps(blockEditTextAttrs(engine, block, headingNumber)),
  });
};

const toNode = (engine: BlockEngine, node: RenderChild, index: number): ReactNode => {
  if (node === null || typeof node === "string") return node;
  const key = ("key" in node ? node.key : undefined) ?? index;
  switch (node.type) {
    case "element": {
      const children = (node.children ?? []).map((child, i) => toNode(engine, child, i));
      const props = { key, ...elementProps(node.attrs, node.on) };
      return children.length ? createElement(node.tag, props, children) : createElement(node.tag, props);
    }
    case "text":
      return createElement(BlockEditText, {
        key,
        block: node.block,
        engine,
        headingNumber: node.headingNumber,
      });
    case "tree":
      return createElement(BlockTree, { key, ids: node.ids, engine: node.engine ?? engine });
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

export const BlockNode = ({
  engine,
  block,
  headingNumber,
}: {
  engine: BlockEngine;
  block: MarBlock;
  headingNumber?: string;
}): ReactNode => {
  const [active, setActive] = useState(0);
  return toNode(
    engine,
    renderBlockNode(engine, block, { headingNumber, active, setActive, hasView: hasBlockView }),
    0,
  );
};

export const BlockTree = ({ engine, ids }: { engine: BlockEngine; ids: BlockId[] }): ReactNode =>
  renderBlockTree(engine, ids).map(({ block, headingNumber }) =>
    createElement(BlockNode, { key: block.id, block, engine, headingNumber }),
  );
