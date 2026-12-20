import { createElement, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import type { MarBlock } from "@/model/types";
import type { BlockEngine } from "@/engine/BlockEngine";
import { renderBlockNode, renderBlockTree, treeEngine } from "@/render/renderNode";
import { blockEditTextAttrs, createBlockEditText } from "@/render/editText";
import { blockTag } from "@/render/nodeProps";
import { createDrawing, elementProps, mountIcon } from "./drawing";

export { elementProps, useBlockChildren } from "./drawing";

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

export const { BlockNode, BlockTree } = createDrawing<BlockEngine>({
  node: renderBlockNode,
  blocks: renderBlockTree,
  Text: BlockEditText,
  nested: treeEngine,
});
