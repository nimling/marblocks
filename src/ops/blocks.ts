import type { BlockId, FrontmatterEntry, MarBlock, MarDocument, Selection } from "../model/types";
import { accepts, categoryOf, defaultOptions, emptyContent, makeBlock, makeDocument } from "../model/schema";
import {
  childIds,
  descendantIds,
  getBlock,
  insertBlock,
  locate,
  putBlocks,
  removeBlock,
  unlinkBlock,
  updateBlock,
} from "../model/tree";

export const setBlockKind = (
  doc: MarDocument,
  blockId: BlockId,
  kind: string,
  options: Record<string, unknown> = {},
): { doc: MarDocument; selection: Selection } => ({
  doc: updateBlock(doc, blockId, (b) => ({
    ...b,
    type: categoryOf(kind),
    kind,
    options: { ...defaultOptions(kind), ...options },
    content: Array.isArray(b.content) ? b.content : emptyContent(kind),
  })),
  selection: {
    kind: "text",
    anchor: { blockId, offset: 0 },
    head: { blockId, offset: 0 },
  },
});

export const setFrontmatter = (
  doc: MarDocument,
  frontmatter: FrontmatterEntry[],
): { doc: MarDocument } => ({ doc: { ...doc, frontmatter } });

const wrap = (kind: string, childId: BlockId): MarBlock => makeBlock(kind, {}, [childId]);

export const adapt = (
  doc: MarDocument,
  block: MarBlock,
  destParentKind: string | null,
): { doc: MarDocument; block: MarBlock } => {
  if (accepts(destParentKind, block.kind)) return { doc, block };

  const wrapper =
    destParentKind === "bulletList" || destParentKind === "orderedList"
      ? wrap("listItem", block.id)
      : destParentKind === "taskList"
        ? wrap("taskItem", block.id)
        : destParentKind === "columnList"
          ? wrap("column", block.id)
          : destParentKind === "features"
            ? wrap("feature", block.id)
            : destParentKind === "tabs"
              ? wrap("tab", block.id)
              : destParentKind === "tableRow"
                ? wrap("tableCell", block.id)
                : null;
  if (wrapper) return { doc: putBlocks(doc, [wrapper]), block: wrapper };

  if (
    block.kind === "listItem" ||
    block.kind === "taskItem" ||
    block.kind === "column" ||
    block.kind === "feature" ||
    block.kind === "tab"
  ) {
    const first = getBlock(doc, childIds(block)[0] ?? "");
    if (first) return { doc, block: first };
  }
  return { doc, block };
};

const TEMPLATE_ROOT_KINDS = new Set(["section"]);

export const acceptsAtRoot = (doc: MarDocument, kind: string): boolean =>
  doc.type === "template" ? TEMPLATE_ROOT_KINDS.has(kind) : accepts(null, kind);

export const dropBlock = (
  doc: MarDocument,
  dragId: BlockId,
  parentId: BlockId | null,
  refId: BlockId | null,
  before: boolean,
): { doc: MarDocument; selection: Selection | null } => {
  const drag = getBlock(doc, dragId);
  if (!drag) return { doc, selection: null };
  const parentKind = parentId ? getBlock(doc, parentId)?.kind ?? null : null;
  const unlinked = unlinkBlock(doc, dragId);
  const adapted = adapt(unlinked, drag, parentKind);
  let next = adapted.doc;
  if (refId) {
    const loc = locate(next, refId);
    if (!loc) return { doc, selection: null };
    if (loc.parentId === null && !acceptsAtRoot(doc, adapted.block.kind))
      return { doc, selection: null };
    next = insertBlock(next, adapted.block, loc.parentId, loc.index + (before ? 0 : 1));
  } else {
    if (parentId === null && !acceptsAtRoot(doc, adapted.block.kind))
      return { doc, selection: null };
    next = insertBlock(next, adapted.block, parentId, 0);
  }
  return { doc: next, selection: null };
};

const topIds = (doc: MarDocument, ids: BlockId[]): BlockId[] =>
  ids.filter((id) => doc.blocks[id] && !ids.some((other) => other !== id && descendantIds(doc, other).includes(id)));

export const cutBlocks = (doc: MarDocument, ids: BlockId[]): MarDocument => {
  const top = topIds(doc, ids);
  const blocks: Record<BlockId, MarBlock> = {};
  for (const id of top) {
    for (const each of [id, ...descendantIds(doc, id)]) {
      const block = doc.blocks[each];
      if (block) blocks[each] = block;
    }
  }
  return makeDocument(top, blocks);
};

export const putGuarded = (doc: MarDocument, ids: BlockId[], guarded: MarBlock): MarDocument => {
  const top = topIds(doc, ids);
  const at = top[0] ? locate(doc, top[0]) : null;
  if (!at) return doc;
  let next = insertBlock(doc, guarded, at.parentId, at.index);
  for (const id of top) next = removeBlock(next, id);
  return next;
};

export const takeGuarded = (doc: MarDocument, id: BlockId, content: MarDocument): MarDocument => {
  const at = locate(doc, id);
  if (!at) return doc;
  let next = putBlocks(removeBlock(doc, id), Object.values(content.blocks));
  content.root.forEach((rootId, offset) => {
    const block = next.blocks[rootId];
    if (block) next = insertBlock(next, block, at.parentId, at.index + offset);
  });
  return next;
};
