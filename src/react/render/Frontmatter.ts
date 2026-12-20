import { createElement, type ReactElement } from "react";
import type { FrontmatterEntry } from "@/model/types";
import { frontmatterRows } from "@/render/frontmatterView";

export const Frontmatter = ({ entries }: { entries: FrontmatterEntry[] }): ReactElement =>
  createElement(
    "dl",
    { className: "mar-frontmatter" },
    frontmatterRows(entries).map((row) =>
      createElement(
        "div",
        { key: row.key, className: "mar-frontmatter-row", "data-kind": row.kind },
        createElement("dt", { className: "mar-frontmatter-key" }, row.key),
        createElement(
          "dd",
          { className: "mar-frontmatter-value" },
          row.kind === "list"
            ? row.items.map((item) => createElement("span", { key: item, className: "mar-frontmatter-item" }, item))
            : row.text,
        ),
      ),
    ),
  );
