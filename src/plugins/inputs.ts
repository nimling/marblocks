import { stylingSettings, type MarBlockPlugin } from "./types";
import { optionalAttr, omitBoolAttr, numberAttr, inputGating } from "./attrs";
import { drawInputs } from "./inputs/draw";
import { inputsMenu } from "./inputs/menu";
import { inputsSlash } from "./inputs/slash";
import { emailInputs } from "./inputs/email";

export const inputsPlugin: MarBlockPlugin = {
  name: "inputs",
  shared: [...stylingSettings],
  blocks: {
    textInput: { category: "data", contentShape: "delta", settings: [{ name: "key", type: "text", default: "" }, { name: "label", type: "text", default: "" }, { name: "multiline", type: "boolean", default: false }, { name: "required", type: "boolean", default: false }, { name: "interactive", type: "boolean", default: true }, { name: "script", type: "text", default: "" }], flow: true },
    choiceInput: { category: "data", contentShape: "delta", settings: [{ name: "key", type: "text", default: "" }, { name: "label", type: "text", default: "" }, { name: "options", type: "list", default: [] }, { name: "multi", type: "boolean", default: false }, { name: "target", type: "text", default: "" }, { name: "required", type: "boolean", default: false }, { name: "interactive", type: "boolean", default: true }, { name: "script", type: "text", default: "" }], flow: true },
    ratingInput: { category: "data", contentShape: "delta", settings: [{ name: "key", type: "text", default: "" }, { name: "label", type: "text", default: "" }, { name: "max", type: "number", default: 5 }, { name: "required", type: "boolean", default: false }, { name: "interactive", type: "boolean", default: true }, { name: "script", type: "text", default: "" }], flow: true },
  },
  html: [
    {
      type: "textInput",
      tag: "div",
      dataType: "text-input",
      attrs: [
        optionalAttr("key", "data-key"),
        optionalAttr("label", "data-label"),
        omitBoolAttr("multiline", "data-multiline", true),
        ...inputGating,
      ],
    },
    {
      type: "choiceInput",
      tag: "div",
      dataType: "choice-input",
      attrs: [
        optionalAttr("key", "data-key"),
        optionalAttr("label", "data-label"),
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
        omitBoolAttr("multi", "data-multi", true),
        optionalAttr("target", "data-target"),
        ...inputGating,
      ],
    },
    {
      type: "ratingInput",
      tag: "div",
      dataType: "rating-input",
      attrs: [
        optionalAttr("key", "data-key"),
        optionalAttr("label", "data-label"),
        numberAttr("max", "data-max"),
        ...inputGating,
      ],
    },
  ],
  draw: drawInputs,
  menu: inputsMenu,
  slash: inputsSlash,
  email: emailInputs,
  fenced: ["textInput","choiceInput","ratingInput"],
};

export default inputsPlugin;
