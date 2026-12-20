import type { ReaderEngine } from "../reader/engine";
import { drawBlockNode, drawBlockTree } from "../reader/draw";
import { createReaderText, readerTextAttrs } from "../reader/text";
import { drawTree, type TreeDrawing, type TreeRenderer } from "./tree";

const reading: TreeDrawing<ReaderEngine> = {
  node: drawBlockNode,
  blocks: drawBlockTree,
  textAttrs: (_engine, block, headingNumber) => readerTextAttrs(block, headingNumber),
  text: createReaderText,
  nested: (engine, node) => node.engine ?? engine,
};

export const createReaderTree = (engine: ReaderEngine, surface: HTMLElement): TreeRenderer =>
  drawTree(engine, surface, reading);
