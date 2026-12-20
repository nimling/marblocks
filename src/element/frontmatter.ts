import type { FrontmatterEntry } from "../model/types";
import { frontmatterRows } from "../render/frontmatterView";

const el = (tag: string, className: string, text = ""): HTMLElement => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export const drawFrontmatter = (target: HTMLElement, entries: FrontmatterEntry[]): void => {
  target.replaceChildren(
    ...frontmatterRows(entries).map((row) => {
      const line = el("div", "mar-frontmatter-row");
      line.dataset.kind = row.kind;
      const value = el("dd", "mar-frontmatter-value", row.kind === "list" ? "" : row.text);
      if (row.kind === "list") value.append(...row.items.map((item) => el("span", "mar-frontmatter-item", item)));
      line.append(el("dt", "mar-frontmatter-key", row.key), value);
      return line;
    }),
  );
};
