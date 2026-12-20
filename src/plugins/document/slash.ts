import type { MarBlockPlugin } from "../types";

export const documentSlash: NonNullable<MarBlockPlugin["slash"]> = [
  { title: "Page break", kind: "break", icon: "printer", description: "Start a new page", keywords: ["break", "page", "print"] },
  { title: "Template field", kind: "template", icon: "code", description: "Reference to a field of the data", keywords: ["template", "field", "placeholder", "variable"] },
  {
    title: "Template repeat",
    kind: "template",
    layout: true,
    icon: "repeat",
    description: "Blocks repeated once per element of a field",
    keywords: ["template", "repeat", "range", "list"],
  },
];
