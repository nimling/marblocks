import { stylingSettings, type MarBlockPlugin } from "./types";
import { optionalAttr } from "./attrs";
import { drawDocument } from "./document/draw";
import { documentMarkdown } from "./document/markdown";
import { documentMenu } from "./document/menu";
import { documentSlash } from "./document/slash";
import { emailDocument } from "./document/email";

const FLOW = "flow" as const;

export const documentPlugin: MarBlockPlugin = {
  name: "document",
  shared: [...stylingSettings],
  blocks: {
    template: { category: "template", contentShape: "either", settings: [{ name: "field", type: "text", default: "" }], childKinds: FLOW, flow: true },
    break: { category: "shape", role: "pageBreak", contentShape: "none", settings: [{ name: "mode", type: "text", default: "always" }], flow: true },
  },
  html: [
    {
      type: "template",
      tag: "div",
      dataType: "template",
      attrs: [optionalAttr("field", "data-field")],
    },
    {
      type: "break",
      tag: "div",
      dataType: "break",
      attrs: [
        {
          name: "mode",
          parse: (el) => el.getAttribute("data-mode") || "always",
          render: (value) => ({
            "data-mode": String(value),
            style: `break-after:${value === "always" ? "page" : String(value)}`,
          }),
        },
      ],
    },
  ],
  draw: drawDocument,
  markdown: documentMarkdown,
  menu: documentMenu,
  slash: documentSlash,
  email: emailDocument,
  fenced: ["template","break"],
};

export default documentPlugin;
