import type { BlockEngine } from "../engine/BlockEngine";
import { renderBlockNode, renderBlockTree, treeEngine } from "./renderNode";
import { MarBlockEditText } from "./MarBlockEditText";
import { createDrawing } from "./vueDrawing";

export const { BlockNode, BlockTree } = createDrawing<BlockEngine>({
  node: renderBlockNode,
  blocks: renderBlockTree,
  Text: MarBlockEditText,
  nested: treeEngine,
});
