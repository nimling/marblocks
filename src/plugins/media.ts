import { framingSettings, objectFitSetting, stylingSettings, type MarBlockPlugin, readonlyDisplaySetting } from "./types";
import { dataAttr, passAttr, optionalAttr, boolAttr, omitBoolAttr, numberAttr, roAttr, mediaSrc, urlAttr, displayAttr, sizeAttrs, framingAttrs } from "./attrs";
import { drawMedia } from "./media/draw";
import { mediaAssetOptions, mediaReadAs, mediaViewOptions } from "./media/hooks";
import { mediaMarkdown } from "./media/markdown";
import { mediaMenu } from "./media/menu";
import { mediaSlash } from "./media/slash";
import { emailMedia } from "./media/email";
export const mediaPlugin: MarBlockPlugin = {
  name: "media",
  shared: [...stylingSettings],
  blocks: {
    video: { category: "data", contentShape: "delta", settings: [{ name: "src", type: "url", default: "" }, { name: "name", type: "text", default: null }, { name: "align", type: "choice", default: "center", choices: ["left","center","right"] }, { name: "fit", type: "boolean", default: true }, { name: "height", type: "number", default: null }, { name: "autoplay", type: "boolean", default: false }, { name: "poster", type: "url", label: "Poster", description: "The still shown before the video plays" }, { name: "caption", type: "text", label: "Caption", description: "Shown under the video" }, { name: "duration", type: "number", label: "Duration", description: "The length in seconds, shown beside the caption" }, { name: "assetId", type: "text", label: "Asset", description: "The id of the stored video" }, objectFitSetting, ...framingSettings, readonlyDisplaySetting], flow: true },
    audio: { category: "data", contentShape: "delta", settings: [{ name: "src", type: "url", default: "" }, { name: "name", type: "text", default: null }, { name: "title", type: "text", default: "" }, { name: "description", type: "text", default: "" }, { name: "layout", type: "choice", default: "large", choices: ["large","full","card","slim","compact","meta","mini"] }, { name: "cover", type: "url", default: "" }, { name: "waveform", type: "list", default: [] }, { name: "autoplay", type: "boolean", default: false }, readonlyDisplaySetting], flow: true },
    pdf: { category: "data", contentShape: "delta", settings: [{ name: "src", type: "url", default: "" }, { name: "name", type: "text", default: null }, { name: "fullWidth", type: "boolean", default: true }, { name: "height", type: "number", default: null }, readonlyDisplaySetting], flow: true },
    file: { category: "data", contentShape: "delta", settings: [{ name: "assetId", type: "text", default: null }, { name: "name", type: "text", default: "File" }, { name: "url", type: "url", default: null }, { name: "mimeType", type: "text", default: "" }, readonlyDisplaySetting], flow: true },
    embed: { category: "data", contentShape: "delta", settings: [{ name: "url", type: "url", default: null }, { name: "fullWidth", type: "boolean", default: true }, { name: "height", type: "number", default: null }, readonlyDisplaySetting], flow: true },
    bookmark: { category: "data", contentShape: "delta", settings: [{ name: "url", type: "url", default: null }, { name: "display", type: "choice", default: null, choices: ["card","inline"] }, { name: "title", type: "text", label: "Title", description: "Shown on the card before the title of the linked page" }, { name: "description", type: "text", label: "Description", description: "Shown on the card before the description of the linked page" }, { name: "label", type: "text", label: "Button", description: "A button on the card with this text. The whole card stays the link" }, readonlyDisplaySetting], flow: true },
    map: { category: "data", contentShape: "delta", settings: [{ name: "lat", type: "number", default: 59.9139 }, { name: "lng", type: "number", default: 10.7522 }, { name: "zoom", type: "number", default: 13 }, { name: "label", type: "text", default: "" }, { name: "address", type: "text", default: "" }, { name: "variant", type: "choice", default: "inline", choices: ["inline","card"] }, { name: "interactive", type: "boolean", default: false }], flow: true },
    imageGrid: { category: "data", contentShape: "delta", text: true, settings: [{ name: "caption", type: "text", label: "Caption", description: "Shown under the grid" }, { name: "images", type: "list", default: [] }, { name: "columns", type: "number", default: 3 }, { name: "rows", type: "number", default: 2 }, { name: "gap", type: "number", default: 0 }, { name: "radius", type: "number", default: 0 }, { name: "showTitle", type: "boolean", default: true }, { name: "titleSize", type: "choice", default: "md", choices: ["sm","md","lg","xl"] }, objectFitSetting, ...framingSettings], flow: true },
    meetingNotes: { category: "data", contentShape: "delta", settings: [{ name: "recId", type: "text", default: null }, { name: "transcript", type: "text", default: "" }], flow: true },
  },
  html: [
    {
      type: "video",
      tag: "div",
      dataType: "video",
      attrs: [
        ...mediaSrc,
        dataAttr("align", "data-align", "center", false),
        boolAttr("fit", "data-fit", true),
        numberAttr("height", "data-height"),
        boolAttr("autoplay", "data-autoplay", false),
        optionalAttr("poster", "data-poster"),
        optionalAttr("caption", "data-caption"),
        optionalAttr("duration", "data-duration"),
        optionalAttr("assetId", "data-asset-id"),
        optionalAttr("objectFit", "data-object-fit"),
        ...framingAttrs,
      ],
    },
    {
      type: "audio",
      tag: "div",
      dataType: "audio",
      attrs: [
        ...mediaSrc,
        optionalAttr("title", "data-title"),
        optionalAttr("description", "data-description"),
        dataAttr("layout", "data-layout", "large", false),
        optionalAttr("cover", "data-cover"),
        {
          name: "waveform",
          parse: (el) => {
            try {
              return JSON.parse(el.getAttribute("data-waveform") || "[]");
            } catch {
              return [];
            }
          },
          render: (value) =>
            Array.isArray(value) && value.length
              ? { "data-waveform": JSON.stringify(value) }
              : null,
        },
        boolAttr("autoplay", "data-autoplay", false),
      ],
    },
    {
      type: "pdf",
      tag: "div",
      dataType: "pdf",
      attrs: [...mediaSrc, ...sizeAttrs],
    },
    {
      type: "file",
      tag: "div",
      dataType: "file",
      attrs: [
        passAttr("assetId", "data-asset-id"),
        passAttr("name", "data-name"),
        passAttr("url", "data-url"),
        optionalAttr("mimeType", "data-mime"),
        ...roAttr,
      ],
    },
    {
      type: "embed",
      tag: "div",
      dataType: "embed",
      attrs: [...urlAttr, ...sizeAttrs],
    },
    {
      type: "bookmark",
      tag: "div",
      dataType: "link-preview",
      attrs: [...urlAttr, ...displayAttr, optionalAttr("title", "data-title"), optionalAttr("description", "data-description"), optionalAttr("label", "data-label")],
    },
    {
      type: "bookmark",
      tag: "div",
      dataType: "bookmark",
      attrs: [...urlAttr, ...displayAttr, optionalAttr("title", "data-title"), optionalAttr("description", "data-description"), optionalAttr("label", "data-label")],
    },
    {
      type: "map",
      tag: "div",
      dataType: "map",
      attrs: [
        numberAttr("lat", "data-lat"),
        numberAttr("lng", "data-lng"),
        numberAttr("zoom", "data-zoom"),
        optionalAttr("label", "data-label"),
        optionalAttr("address", "data-address"),
        dataAttr("variant", "data-variant", "inline", true),
        omitBoolAttr("interactive", "data-interactive", true),
      ],
    },
    {
      type: "imageGrid",
      tag: "div",
      dataType: "image-grid",
      attrs: [
        optionalAttr("caption", "data-caption"),
        {
          name: "images",
          parse: (el) => {
            try {
              return JSON.parse(el.getAttribute("data-images") || "[]");
            } catch {
              return [];
            }
          },
          render: (value) =>
            Array.isArray(value) && value.length
              ? { "data-images": JSON.stringify(value) }
              : null,
        },
        numberAttr("columns", "data-columns"),
        numberAttr("rows", "data-rows"),
        numberAttr("gap", "data-gap"),
        numberAttr("radius", "data-radius"),
        boolAttr("showTitle", "data-show-title", true),
        dataAttr("titleSize", "data-title-size", "md", true),
        optionalAttr("objectFit", "data-object-fit"),
        ...framingAttrs,
      ],
    },
    {
      type: "meetingNotes",
      tag: "div",
      dataType: "meeting-notes",
      attrs: [
        optionalAttr("recId", "data-rec-id"),
        optionalAttr("transcript", "data-transcript"),
      ],
    },
  ],
  draw: drawMedia,
  markdown: mediaMarkdown,
  menu: mediaMenu,
  slash: mediaSlash,
  readAs: mediaReadAs,
  viewOptions: mediaViewOptions,
  mediaOptions: mediaAssetOptions,
  email: emailMedia,
  fenced: ["video","audio","pdf","file","embed","bookmark","map","imageGrid","meetingNotes"],
};
export default mediaPlugin;
