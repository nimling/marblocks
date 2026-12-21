import type { MarBlockPlugin } from "../types";

export const containersSlash: NonNullable<MarBlockPlugin["slash"]> = [
  { title: "Toggle", kind: "toggle", icon: "chevron-right", description: "Collapsible block", keywords: ["collapse", "accordion"] },
  { title: "Callout", kind: "callout", icon: "info", description: "Highlighted note", keywords: ["note", "info", "warning"] },
  {
    title: "Section",
    kind: "section",
    edit: "open",
    icon: "heading-1",
    description: "Titled section with a body",
    keywords: ["section", "template", "heading", "part"],
  },
  { title: "Columns", kind: "columnList", icon: "sidebar", description: "Side by side columns", keywords: ["column", "grid"] },
  { title: "Metrics", kind: "metrics", icon: "bar-chart", description: "Key figures side by side", keywords: ["metric", "number", "figure", "stat", "kpi"] },
  { title: "Facts", kind: "facts", icon: "list", description: "Labels and their values in a box", keywords: ["fact", "definition", "spec", "details"] },
];
