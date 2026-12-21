import { framingSettings, stylingSettings, type BlockSettingDef, type MarBlockPlugin } from "./types";
import { dataAttr, passAttr, optionalAttr, boolAttr, omitBoolAttr, numberAttr, framingAttrs } from "./attrs";
import type { MarBlock } from "../model/types";
import type { MarkdownHooks } from "../formats/markdownHooks";

/** Whether a setting holds a value, so a null or an empty one is left out. */
const isSet = (value: unknown): boolean => value !== undefined && value !== null && value !== "";

/** Whether a picture carries a setting that a plain Markdown image cannot hold: its size, its aspect, the region it shows or a fit other than cover. */
const isFramed = (block: MarBlock): boolean =>
  isSet(block.options.size) ||
  isSet(block.options.aspect) ||
  isSet(block.options.frame) ||
  (isSet(block.options.objectFit) && block.options.objectFit !== "cover");

/** A quote with an author or a role is a fence with its options as JSON, which holds the quote's blocks. */
const isAttributed = (block: MarBlock): boolean => isSet(block.options.author) || isSet(block.options.role);

/** An image is the plain `![alt](src)` form, and a fence with its options as JSON when one of those settings is set, or a caption. */
const standardMarkdown: MarkdownHooks = {
  write: {
    image: {
      natural: (block, kit) =>
        isFramed(block) || isSet(block.options.caption) ? kit.wrap("image", JSON.stringify(block.options), "") : null,
    },
    blockquote: {
      natural: (block, kit) =>
        isAttributed(block) ? kit.wrap("blockquote", JSON.stringify(block.options), kit.children(block, 0)) : null,
    },
  },
  fence: ({ name, info, inner }, kit) => {
    if (name === "image") return kit.makeBlock("image", kit.json(info));
    if (name === "blockquote") return kit.makeBlock("blockquote", kit.json(info), inner ? kit.parse(inner) : []);
    return null;
  },
};

const FLOW = "flow" as const;

const font = (name: string, choices: string[]): BlockSettingDef => ({ name, type: "choice", store: "block", group: "styling", choices });

/** The settings every block carries, whatever plugin it comes from. */
export const standardShared: BlockSettingDef[] = [
  ...stylingSettings,
  font("fontFamily", ["inherit", "sans", "serif", "mono", "rounded", "inter", "source-serif", "jetbrains-mono", "nunito"]),
  font("fontSize", ["sm", "md", "lg", "xl"]),
  font("lineHeight", ["tight", "normal", "relaxed", "loose"]),
  { name: "edit", type: "choice", store: "block", group: "behaviour", default: "open", choices: ["open", "lockBlock", "lockContent", "locked"] },
  { name: "read", type: "choice", store: "block", group: "behaviour", default: "document", choices: ["document", "section"] },
];

/** The standard Markdown blocks: the base every document is made of. */
export const standardPlugin: MarBlockPlugin = {
  name: "standard",
  shared: standardShared,
  blocks: {
    paragraph: { category: "data", contentShape: "delta", text: true, settings: [{ name: "align", type: "choice", default: "left", choices: ["left","center","right","justify"] }, { name: "width", type: "choice", default: "full", choices: ["full","narrow"] }, { name: "wrap", type: "choice", default: "wrap", choices: ["wrap","balance","nowrap"] }, { name: "padTop", type: "choice", default: "none", choices: ["none","sm","md","lg"] }], flow: true },
    heading: { category: "data", contentShape: "delta", text: true, settings: [{ name: "level", type: "number", default: 1 }, { name: "collapsed", type: "boolean", default: false }], flow: true },
    title: { category: "data", contentShape: "delta", text: true, flow: true },
    blockquote: { category: "layout", role: "nest", contentShape: "slot", settings: [{ name: "variant", type: "choice", default: "default", choices: ["default","primary","muted"] }, { name: "size", type: "choice", default: "md", choices: ["sm","md","lg"] }, { name: "author", type: "text", label: "Author", description: "Who the quote is from, drawn under it" }, { name: "role", type: "text", label: "Role", description: "The role of the author, drawn after the name" }], childKinds: FLOW, flow: true },
    bulletList: { category: "layout", contentShape: "slot", childKinds: ["listItem"], flow: true },
    orderedList: { category: "layout", contentShape: "slot", settings: [{ name: "listStyle", type: "choice", default: "decimal", choices: ["decimal","lower-alpha","lower-roman"] }], childKinds: ["listItem"], flow: true },
    listItem: { category: "layout", contentShape: "slot", childKinds: ["paragraph","bulletList","orderedList","taskList"] },
    taskList: { category: "layout", contentShape: "slot", childKinds: ["taskItem"], flow: true },
    taskItem: { category: "layout", contentShape: "slot", settings: [{ name: "checked", type: "boolean", default: false }], childKinds: ["paragraph","bulletList","orderedList","taskList"] },
    code: { category: "data", contentShape: "delta", settings: [{ name: "language", type: "text", default: "plaintext" }, { name: "lineNumbers", type: "boolean", default: true }, { name: "lineWrap", type: "boolean", default: false }, { name: "caption", type: "text", label: "Caption", description: "The line drawn under the code" }], flow: true },
    html: { category: "data", contentShape: "delta", settings: [{ name: "html", type: "text", default: "" }, { name: "source", type: "boolean", default: false }], flow: true },
    horizontalRule: { category: "shape", contentShape: "none", flow: true },
    guarded: { category: "data", contentShape: "none", edit: "lockContent" },
    image: { category: "data", contentShape: "delta", settings: [{ name: "src", type: "url", default: "" }, { name: "alt", type: "text", label: "Alt text", description: "The text a reader and a screen reader get for the picture" }, { name: "caption", type: "text", label: "Caption", description: "The line drawn under the picture" }, { name: "align", type: "choice", default: "center", choices: ["left","center","right"] }, { name: "fit", type: "boolean", default: true }, { name: "objectFit", type: "choice", default: "cover", choices: ["cover","contain","fill","none","scale-down"] }, { name: "height", type: "number", default: null }, { name: "cropX", type: "number", default: 0 }, { name: "cropY", type: "number", default: 0 }, { name: "cropScale", type: "number", default: 1 }, ...framingSettings], flow: true },
    table: { category: "layout", contentShape: "slot", settings: [{ name: "align", type: "choice", default: "left", choices: ["left","center","right"] }, { name: "fullWidth", type: "boolean", default: false }, { name: "textAlign", type: "choice", default: "left", choices: ["left","center","right"] }], childKinds: ["tableRow"], flow: true },
    tableRow: { category: "layout", contentShape: "slot", childKinds: ["tableHeader","tableCell"] },
    tableHeader: { category: "layout", contentShape: "slot", settings: [{ name: "colspan", type: "number", default: 1 }, { name: "rowspan", type: "number", default: 1 }], childKinds: FLOW },
    tableCell: { category: "layout", contentShape: "slot", settings: [{ name: "colspan", type: "number", default: 1 }, { name: "rowspan", type: "number", default: 1 }], childKinds: FLOW },
  },
  html: [
    {
      type: "paragraph",
      tag: "p",
      attrs: [
        dataAttr("align", "data-align", "left", true),
        dataAttr("width", "data-width", "full", true),
        dataAttr("wrap", "data-wrap", "wrap", true),
        dataAttr("padTop", "data-pt", "none", true),
      ],
    },
    {
      type: "heading",
      tag: "h",
      attrs: [omitBoolAttr("collapsed", "data-collapsed", true), optionalAttr("anchor", "id")],
    },
    {
      type: "title",
      tag: "h1",
      dataType: "title",
      attrs: [],
    },
    {
      type: "blockquote",
      tag: "blockquote",
      attrs: [
        dataAttr("variant", "data-variant", "default", true),
        dataAttr("size", "data-size", "md", true),
        optionalAttr("author", "data-author"),
        optionalAttr("role", "data-role"),
      ],
    },
    { type: "bulletList", tag: "ul", attrs: [] },
    {
      type: "orderedList",
      tag: "ol",
      attrs: [dataAttr("listStyle", "data-list-style", "decimal", true)],
    },
    { type: "listItem", tag: "li", attrs: [] },
    {
      type: "taskList",
      tag: "ul",
      dataType: "taskList",
      attrs: [],
    },
    {
      type: "taskItem",
      tag: "li",
      dataType: "taskItem",
      attrs: [boolAttr("checked", "data-checked", false)],
    },
    {
      type: "code",
      tag: "pre",
      attrs: [dataAttr("language", "data-language", "plaintext", false), optionalAttr("caption", "data-caption")],
    },
    {
      type: "horizontalRule",
      tag: "hr",
      attrs: [],
    },
    {
      type: "image",
      tag: "div",
      attrs: [
        passAttr("src", "src"),
        optionalAttr("alt", "data-alt"),
        optionalAttr("caption", "data-caption"),
        optionalAttr("title", "data-title"),
        dataAttr("align", "data-align", "center", false),
        {
          name: "fit",
          parse: (el) => el.getAttribute("data-fit") !== "0",
          render: (value) => ({ "data-fit": value ? "1" : "0" }),
        },
        dataAttr("objectFit", "data-object-fit", "cover", false),
        numberAttr("height", "style-height"),
        numberAttr("cropX", "data-crop-x"),
        numberAttr("cropY", "data-crop-y"),
        numberAttr("cropScale", "data-crop-scale"),
        ...framingAttrs,
      ],
    },
    {
      type: "table",
      tag: "table",
      attrs: [
        dataAttr("align", "data-align", "left", false),
        boolAttr("fullWidth", "data-full-width", false),
        dataAttr("textAlign", "data-text-align", "left", false),
      ],
    },
    { type: "tableRow", tag: "tr", attrs: [] },
    {
      type: "tableHeader",
      tag: "th",
      attrs: [numberAttr("colspan", "colspan"), numberAttr("rowspan", "rowspan"), optionalAttr("align", "data-align")],
    },
    {
      type: "tableCell",
      tag: "td",
      attrs: [numberAttr("colspan", "colspan"), numberAttr("rowspan", "rowspan"), optionalAttr("align", "data-align")],
    },
  ],
  fenced: ["title", "guarded"],
  markdown: standardMarkdown,
  viewOptions: { image: (c) => ({ requestMedia: c.requestMedia }) },
};

export default standardPlugin;
