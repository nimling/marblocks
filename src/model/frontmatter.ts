import type { IconType } from "@/types/icon.types";

export type PropertyKind = "text" | "number" | "boolean" | "date" | "url" | "list" | "empty" | "object";

const DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const URL_SHAPE = /^https?:\/\/\S+$/i;

const isScalar = (value: unknown): boolean =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

export const propertyKind = (value: unknown): PropertyKind => {
  if (value === null || value === undefined) return "empty";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (typeof value === "string") {
    if (URL_SHAPE.test(value)) return "url";
    return DATE.test(value) ? "date" : "text";
  }
  return Array.isArray(value) && value.every(isScalar) ? "list" : "object";
};

export const PROPERTY_ICONS: Record<PropertyKind, IconType> = {
  text: "align-left",
  number: "hashtag",
  boolean: "check-square",
  date: "calendar",
  url: "link",
  list: "list",
  empty: "align-left",
  object: "code",
};

export const propertyItems = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : [];

export const propertyText = (value: unknown): string => {
  const kind = propertyKind(value);
  if (kind === "empty") return "";
  if (kind === "list") return propertyItems(value).join(", ");
  if (kind === "object") return JSON.stringify(value);
  return String(value);
};

export const propertyListFrom = (text: string, previous: unknown[]): unknown[] =>
  text
    .split(",")
    .map((token) => token.trim())
    .filter((token) => token !== "")
    .map((token) => previous.find((item) => String(item) === token) ?? token);
