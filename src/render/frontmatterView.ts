import { propertyItems, propertyKind, propertyText, type PropertyKind } from "../model/frontmatter";
import type { FrontmatterEntry } from "../model/types";

export interface FrontmatterRow {
  key: string;
  kind: PropertyKind;
  text: string;
  items: string[];
}

export const frontmatterRows = (entries: FrontmatterEntry[]): FrontmatterRow[] =>
  entries.map(({ key, value }) => {
    const kind = propertyKind(value);
    return { key, kind, text: propertyText(value), items: kind === "list" ? propertyItems(value) : [] };
  });
