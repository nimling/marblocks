import { stylingSettings, type MarBlockPlugin } from "./types";
import { dataAttr, passAttr, optionalAttr, boolAttr, omitBoolAttr, numberAttr } from "./attrs";
import { drawContainers } from "./containers/draw";
import { containersMarkdown } from "./containers/markdown";
import { containersMenu } from "./containers/menu";
import { containersSlash } from "./containers/slash";
import { emailContainers } from "./containers/email";

const FLOW = "flow" as const;

export const containersPlugin: MarBlockPlugin = {
  name: "containers",
  shared: [...stylingSettings],
  blocks: {
    callout: { category: "layout", role: "nest", contentShape: "slot", settings: [{ name: "variant", type: "choice", default: "info", choices: ["info","success","warn","danger","neutral","tip","note","warning","check","abstract","question","failure","bug","example","quote","highlight"] }, { name: "icon", type: "text", default: "info" }], childKinds: FLOW, flow: true },
    toggle: { category: "layout", role: "nest", contentShape: "slot", settings: [{ name: "open", type: "boolean", default: true }, { name: "summary", type: "text", default: "" }, { name: "background", type: "boolean", default: true }], childKinds: FLOW, flow: true },
    section: { category: "layout", role: "section", templateRoot: true, contentShape: "slot", settings: [{ name: "heading", type: "text", default: "" }, { name: "key", type: "text", default: "" }], edit: "lockBlock", read: "document", childKinds: FLOW, flow: true },
    columnList: { category: "layout", role: "columns", dropWhenEmpty: true, wrapWith: "column", contentShape: "slot", childKinds: ["column"], scaffold: ["column", "column"], flow: true },
    column: { category: "layout", role: "column", contentShape: "slot", settings: [{ name: "span", type: "number", default: 1 }], childKinds: FLOW },
    features: { category: "layout", dropWhenEmpty: true, wrapWith: "feature", contentShape: "slot", childKinds: ["feature"], flow: true },
    feature: { category: "layout", role: "nest", contentShape: "slot", childKinds: FLOW },
    actions: { category: "data", contentShape: "delta", settings: [{ name: "items", type: "list", default: [] }], flow: true },
    cards: { category: "layout", role: "nest", contentShape: "slot", childKinds: FLOW, flow: true },
    codeGroup: { category: "layout", dropWhenEmpty: true, contentShape: "slot", childKinds: ["codeBlock"], flow: true },
    tabs: { category: "layout", dropWhenEmpty: true, wrapWith: "tab", contentShape: "slot", childKinds: ["tab"], flow: true },
    tab: { category: "layout", role: "nest", contentShape: "slot", childKinds: FLOW },
    component: { category: "layout", role: "nest", contentShape: "slot", childKinds: FLOW, flow: true },
  },
  html: [
    {
      type: "callout",
      tag: "div",
      dataType: "callout",
      attrs: [
        dataAttr("variant", "data-variant", "info", false),
        passAttr("icon", "data-icon"),
        passAttr("title", "data-title"),
        omitBoolAttr("collapsible", "data-collapsible", true),
        omitBoolAttr("open", "data-open", true),
        optionalAttr("inline", "data-inline"),
      ],
    },
    {
      type: "toggle",
      tag: "div",
      dataType: "toggle",
      attrs: [
        boolAttr("open", "data-open", true),
        optionalAttr("summary", "data-summary"),
        boolAttr("background", "data-bg", true),
      ],
    },
    {
      type: "section",
      tag: "div",
      dataType: "section",
      attrs: [
        optionalAttr("heading", "data-heading"),
        optionalAttr("key", "data-key"),
      ],
    },
    {
      type: "columnList",
      tag: "div",
      dataType: "column-list",
      attrs: [],
    },
    {
      type: "column",
      tag: "div",
      dataType: "column",
      attrs: [
        {
          name: "span",
          parse: (el) => Number(el.getAttribute("data-span")) || 1,
          render: (value) => {
            const span = Number(value) || 1;
            return span === 1
              ? null
              : { "data-span": String(span), style: `flex-grow:${span}` };
          },
        },
      ],
    },
    {
      type: "features",
      tag: "div",
      dataType: "features",
      attrs: [numberAttr("columns", "data-columns")],
    },
    {
      type: "feature",
      tag: "div",
      dataType: "feature",
      attrs: [
        optionalAttr("icon", "data-icon"),
        optionalAttr("title", "data-title"),
        optionalAttr("link", "data-link"),
      ],
    },
    {
      type: "actions",
      tag: "div",
      dataType: "actions",
      attrs: [
        optionalAttr("align", "data-align"),
        {
          name: "items",
          parse: (el) => {
            try {
              return JSON.parse(el.getAttribute("data-items") || "[]");
            } catch {
              return [];
            }
          },
          render: (value) =>
            Array.isArray(value) && value.length
              ? { "data-items": JSON.stringify(value) }
              : null,
        },
      ],
    },
    {
      type: "cards",
      tag: "div",
      dataType: "cards",
      attrs: [],
    },
    {
      type: "codeGroup",
      tag: "div",
      dataType: "code-group",
      attrs: [],
    },
    {
      type: "tabs",
      tag: "div",
      dataType: "tabs",
      attrs: [omitBoolAttr("linked", "data-linked", true)],
    },
    {
      type: "tab",
      tag: "div",
      dataType: "tab",
      attrs: [optionalAttr("label", "data-label")],
    },
    {
      type: "component",
      tag: "div",
      dataType: "component",
      attrs: [],
      optionsAttr: "data-embed",
    },
  ],
  draw: drawContainers,
  markdown: containersMarkdown,
  menu: containersMenu,
  slash: containersSlash,
  email: emailContainers,
  fenced: ["toggle","section","columnList","column","features","feature","actions","cards","codeGroup","tabs","component"],
};

export default containersPlugin;
