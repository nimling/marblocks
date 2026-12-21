import type { AttrSpec } from "../serialize/domSpec";

export const dataAttr = (
  name: string,
  attr: string,
  fallback: string,
  omitDefault = false,
): AttrSpec => ({
  name,
  parse: (el) => el.getAttribute(attr) || fallback,
  render: (value) =>
    omitDefault && value === fallback ? null : { [attr]: String(value) },
});

export const passAttr = (name: string, attr: string): AttrSpec => ({
  name,
  parse: (el) => el.getAttribute(attr),
  render: (value) => (value == null ? null : { [attr]: String(value) }),
});

export const optionalAttr = (name: string, attr: string): AttrSpec => ({
  name,
  parse: (el) => el.getAttribute(attr) || "",
  render: (value) => (value ? { [attr]: String(value) } : null),
});

export const boolAttr = (
  name: string,
  attr: string,
  defaultValue: boolean,
  trueWord = "true",
  falseWord = "false",
): AttrSpec => ({
  name,
  parse: (el) => {
    const raw = el.getAttribute(attr);
    if (raw == null) return defaultValue;
    return raw !== falseWord;
  },
  render: (value) => ({ [attr]: value ? trueWord : falseWord }),
});

export const omitBoolAttr = (
  name: string,
  attr: string,
  emitWhen: boolean,
): AttrSpec => ({
  name,
  parse: (el) => el.getAttribute(attr) === "true",
  render: (value) => (value === emitWhen ? { [attr]: "true" } : null),
});

export const numberAttr = (name: string, attr: string): AttrSpec => ({
  name,
  parse: (el) => {
    const raw = el.getAttribute(attr);
    return raw ? Number(raw) : null;
  },
  render: (value) =>
    value != null ? { [attr]: String(value) } : null,
});

export const roAttr: AttrSpec[] = [dataAttr("readonlyDisplay", "data-ro", "link", false)];

export const inputGating: AttrSpec[] = [
  omitBoolAttr("required", "data-required", true),
  boolAttr("interactive", "data-interactive", true),
  optionalAttr("script", "data-script"),
];

export const mediaSrc: AttrSpec[] = [
  passAttr("src", "src"),
  optionalAttr("name", "data-name"),
  ...roAttr,
];

export const urlAttr: AttrSpec[] = [passAttr("url", "data-url"), ...roAttr];

export const displayAttr: AttrSpec[] = [optionalAttr("display", "data-display")];

export const sizeAttrs: AttrSpec[] = [
  {
    name: "fullWidth",
    parse: (el) => el.getAttribute("data-full-width") !== "false",
    render: (value) =>
      value === false ? { "data-full-width": "false" } : null,
  },
  numberAttr("height", "data-height"),
];


/** An object option kept as JSON in one attribute, left out when it is not set. */
export const jsonAttr = (name: string, attr: string): AttrSpec => ({
  name,
  parse: (el) => {
    try {
      const value: unknown = JSON.parse(el.getAttribute(attr) || "null");
      return value && typeof value === "object" ? value : null;
    } catch {
      return null;
    }
  },
  render: (value) => (value && typeof value === "object" ? { [attr]: JSON.stringify(value) } : null),
});

/** The framing settings in the HTML form of a picture, a video and an image grid. */
export const framingAttrs: AttrSpec[] = [
  optionalAttr("size", "data-size"),
  optionalAttr("aspect", "data-aspect"),
  jsonAttr("frame", "data-frame"),
];

/** A list setting carried as JSON in one attribute, left out when the list is empty. */
export const listAttr = (name: string, attr: string): AttrSpec => ({
  name,
  parse: (el) => {
    try {
      const parsed: unknown = JSON.parse(el.getAttribute(attr) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  render: (value) => (Array.isArray(value) && value.length ? { [attr]: JSON.stringify(value) } : null),
});
