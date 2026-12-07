import type { BlockId, FrontmatterEntry, MarDocument } from "../model/types";
import { isTextKind } from "../model/schema";

export interface DocumentView {
  empty: boolean;
  width: string | undefined;
  padding: string | undefined;
  frontmatter: FrontmatterEntry[];
  numbering: NonNullable<MarDocument["page"]>["numbering"] | null;
  pageCount: number;
  pageNumber: boolean;
  sections: BlockId[];
  stepped: boolean;
}

export const documentView = (doc: MarDocument): DocumentView => {
  const padding = doc.page?.padding;
  const numbering = doc.page?.numbering ?? null;
  const pageCount = doc.root.filter((id) => doc.blocks[id]?.kind === "break").length + 1;
  const sections = doc.root.filter((id) => doc.blocks[id]?.kind === "section");
  return {
    empty: doc.root.every((id) => {
      const block = doc.blocks[id];
      return !!block && isTextKind(block.kind) && !(Array.isArray(block.content) && block.content.length);
    }),
    width: doc.width || undefined,
    padding: padding === undefined ? undefined : `${padding / 16}rem`,
    frontmatter: doc.frontmatter ?? [],
    numbering,
    pageCount,
    pageNumber: !!numbering && !(numbering.skipFirst && pageCount === 1),
    sections,
    stepped: sections.some((id) => doc.blocks[id]?.read === "section"),
  };
};

export const visibleRoot = (doc: MarDocument, view: DocumentView, sectionIndex: number): BlockId[] => {
  if (!view.stepped) return doc.root;
  const current = view.sections[sectionIndex];
  return current ? [current] : [];
};
