import type { BlockId, FrontmatterEntry, MarDocument } from "../model/types";
import { isTextKind, schema } from "../model/schema";

export interface DocumentView {
  empty: boolean;
  width: string | undefined;
  frontmatter: FrontmatterEntry[];
  frontmatterDefault: boolean;
  cssClass: string;
  cssVars: Record<string, string>;
  numbering: NonNullable<MarDocument["page"]>["numbering"] | null;
  pageCount: number;
  pageNumber: boolean;
  sections: BlockId[];
  stepped: boolean;
}

export const documentView = (doc: MarDocument): DocumentView => {
  const numbering = doc.page?.numbering ?? null;
  const pageCount = doc.root.filter((id) => schema[doc.blocks[id]?.kind ?? ""]?.role === "pageBreak").length + 1;
  const sections = doc.root.filter((id) => schema[doc.blocks[id]?.kind ?? ""]?.role === "section");
  return {
    empty: doc.root.every((id) => {
      const block = doc.blocks[id];
      return !!block && isTextKind(block.kind) && !(Array.isArray(block.content) && block.content.length);
    }),
    width: doc.width || undefined,
    frontmatter: doc.frontmatter ?? [],
    frontmatterDefault: doc.options?.render?.frontmatter ?? false,
    cssClass: doc.options?.css?.class ?? "",
    cssVars: Object.fromEntries(
      Object.entries(doc.options?.css?.variables ?? {}).filter(([name]) => name.startsWith("--")),
    ),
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

export const shownFrontmatter = (view: DocumentView, show: boolean | undefined): FrontmatterEntry[] =>
  (show ?? view.frontmatterDefault) ? view.frontmatter : [];
