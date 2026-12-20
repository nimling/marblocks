import { createElement, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import type { MarBlock } from "@/model/types";
import type { ReaderEngine } from "@/reader/engine";
import { drawBlockNode, drawBlockTree } from "@/reader/draw";
import { createReaderText, readerTextAttrs } from "@/reader/text";
import { blockTag } from "@/render/nodeProps";
import { createDrawing, elementProps, mountIcon } from "../render/drawing";

export const BlockReadText = ({
  engine,
  block,
  headingNumber,
}: {
  engine: ReaderEngine;
  block: MarBlock;
  headingNumber?: string;
}): ReactNode => {
  const el = useRef<HTMLElement | null>(null);
  const text = useMemo(() => createReaderText(engine, mountIcon), [engine]);
  useLayoutEffect(() => {
    text.update(el.current, block);
  });
  useEffect(() => () => text.destroy(), [text]);
  return createElement(blockTag(block), { ref: el, ...elementProps(readerTextAttrs(block, headingNumber)) });
};

export const { BlockNode, BlockTree } = createDrawing<ReaderEngine>({
  node: drawBlockNode,
  blocks: drawBlockTree,
  Text: BlockReadText,
  nested: (engine, node) => node.engine ?? engine,
});
