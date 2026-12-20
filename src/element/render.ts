import type { BlockEngine } from "../engine/BlockEngine";
import { blockEditTextAttrs, createBlockEditText } from "../render/editText";
import { renderBlockNode, renderBlockTree, treeEngine } from "../render/renderNode";
import { drawTree, type TreeDrawing, type TreeRenderer } from "./tree";

export type { TreeRenderer } from "./tree";

const editing: TreeDrawing<BlockEngine> = {
  node: renderBlockNode,
  blocks: renderBlockTree,
  textAttrs: blockEditTextAttrs,
  text: createBlockEditText,
  nested: treeEngine,
};

export const createTreeRenderer = (engine: BlockEngine, surface: HTMLElement): TreeRenderer =>
  drawTree(engine, surface, editing);
