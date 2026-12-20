import { stylingSettings, type MarBlockPlugin, readonlyDisplaySetting } from "./types";
import { dataAttr, passAttr, optionalAttr, boolAttr, omitBoolAttr, numberAttr, roAttr } from "./attrs";
import { drawData } from "./data/draw";
import { dataReadAs, dataViewOptions } from "./data/hooks";
import { dataMenu } from "./data/menu";
import { dataSlash } from "./data/slash";
import { emailData } from "./data/email";

export const dataPlugin: MarBlockPlugin = {
  name: "data",
  shared: [...stylingSettings],
  blocks: {
    tableOfContents: { category: "data", contentShape: "delta", settings: [{ name: "showTitle", type: "boolean", default: true }, { name: "bare", type: "boolean", default: false }, { name: "autoWidth", type: "boolean", default: false }, { name: "fontScale", type: "number", default: 1 }, { name: "placement", type: "choice", default: "inline", choices: ["inline","left","right"] }], flow: true },
    pageBlock: { category: "data", contentShape: "delta", settings: [{ name: "assetId", type: "text", default: null }, { name: "label", type: "text", default: "Untitled page" }, { name: "icon", type: "text", default: "file" }, readonlyDisplaySetting], flow: true },
    article: { category: "data", contentShape: "delta", settings: [{ name: "articleId", type: "text", default: null }, { name: "design", type: "choice", default: "uniform", choices: ["uniform","mosaic","text"] }, { name: "radius", type: "choice", default: "default", choices: ["default","none","block","field","content"] }, { name: "arrange", type: "choice", default: "above", choices: ["above","left","right","none"] }, { name: "teaser", type: "choice", default: "long", choices: ["short","long","full"] }, { name: "links", type: "choice", default: "all", choices: ["all","title","more","none"] }, { name: "title", type: "text", default: "" }, { name: "description", type: "text", default: "" }, { name: "date", type: "text", default: null }, { name: "author", type: "text", default: "" }, { name: "imageUrl", type: "url", default: null }, { name: "tags", type: "list", default: [] }, { name: "url", type: "url", default: null }], flow: true },
    weather: { category: "data", contentShape: "delta", settings: [{ name: "lat", type: "number", default: 59.9139 }, { name: "lng", type: "number", default: 10.7522 }, { name: "label", type: "text", default: "" }, { name: "address", type: "text", default: "" }, { name: "variant", type: "choice", default: "card", choices: ["card","inline"] }, { name: "forecast", type: "choice", default: "hours", choices: ["hours","days","none"] }, { name: "count", type: "number", default: 6 }], flow: true },
    countdown: { category: "data", contentShape: "delta", text: true, settings: [{ name: "target", type: "text", default: "" }, { name: "mode", type: "choice", default: "stacked", choices: ["stacked","inline"] }, { name: "background", type: "choice", default: "none", choices: ["none","surface-50","surface-100","surface-200","surface-900","surface-950","primary-100","primary-500","primary-700","blue-700","green-700","red-700","purple-700","orange-700"] }, { name: "backgroundImage", type: "url", default: "" }], flow: true },
    poll: { category: "data", contentShape: "delta", settings: [{ name: "pollId", type: "text", default: "" }, { name: "question", type: "text", default: "" }, { name: "options", type: "list", default: [] }], flow: true },
  },
  html: [
    {
      type: "tableOfContents",
      tag: "div",
      dataType: "table-of-contents",
      attrs: [
        boolAttr("showTitle", "data-show-title", true),
        omitBoolAttr("bare", "data-bare", true),
        omitBoolAttr("autoWidth", "data-auto-width", true),
        dataAttr("placement", "data-placement", "inline", true),
        {
          name: "fontScale",
          parse: (el) => Number(el.getAttribute("data-font-scale")) || 1,
          render: (value) =>
            value && value !== 1 ? { "data-font-scale": String(value) } : null,
        },
      ],
    },
    {
      type: "pageBlock",
      tag: "div",
      dataType: "page-block",
      attrs: [
        passAttr("assetId", "data-asset-id"),
        passAttr("label", "data-label"),
        passAttr("icon", "data-icon"),
        ...roAttr,
      ],
    },
    {
      type: "article",
      tag: "div",
      dataType: "article",
      attrs: [
        passAttr("articleId", "data-article-id"),
        dataAttr("design", "data-design", "uniform", true),
        dataAttr("radius", "data-radius", "default", true),
        dataAttr("arrange", "data-arrange", "above", true),
        dataAttr("teaser", "data-teaser", "long", true),
        dataAttr("links", "data-links", "all", true),
        optionalAttr("title", "data-title"),
        optionalAttr("description", "data-description"),
        optionalAttr("date", "data-date"),
        optionalAttr("author", "data-author"),
        optionalAttr("imageUrl", "data-image-url"),
        {
          name: "tags",
          parse: (el) => {
            try {
              return JSON.parse(el.getAttribute("data-tags") || "[]");
            } catch {
              return [];
            }
          },
          render: (value) =>
            Array.isArray(value) && value.length
              ? { "data-tags": JSON.stringify(value) }
              : null,
        },
        optionalAttr("url", "data-url"),
      ],
    },
    {
      type: "weather",
      tag: "div",
      dataType: "weather",
      attrs: [
        numberAttr("lat", "data-lat"),
        numberAttr("lng", "data-lng"),
        optionalAttr("label", "data-label"),
        optionalAttr("address", "data-address"),
        dataAttr("variant", "data-variant", "card", true),
        dataAttr("forecast", "data-forecast", "hours", true),
        numberAttr("count", "data-count"),
      ],
    },
    {
      type: "countdown",
      tag: "div",
      dataType: "countdown",
      attrs: [
        optionalAttr("target", "data-target"),
        dataAttr("mode", "data-mode", "stacked", true),
        dataAttr("background", "data-background", "none", true),
        optionalAttr("backgroundImage", "data-background-image"),
      ],
    },
    {
      type: "poll",
      tag: "div",
      dataType: "poll",
      attrs: [
        optionalAttr("pollId", "data-poll-id"),
        optionalAttr("question", "data-question"),
        {
          name: "options",
          parse: (el) => {
            try {
              return JSON.parse(el.getAttribute("data-options") || "[]");
            } catch {
              return [];
            }
          },
          render: (value) =>
            Array.isArray(value) && value.length
              ? { "data-options": JSON.stringify(value) }
              : null,
        },
      ],
    },
  ],
  draw: drawData,
  menu: dataMenu,
  slash: dataSlash,
  readAs: dataReadAs,
  readerDraws: { weather: (config) => !!config.resolveWeather },
  viewOptions: dataViewOptions,
  email: emailData,
  fenced: ["tableOfContents","pageBlock","article","weather","countdown","poll"],
};

export default dataPlugin;
