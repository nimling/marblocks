import type { MarContentType, MarDocument } from "../model/types";
import { makeDocument } from "../model/schema";
import { marDocumentFromHtml } from "./htmlParse";
import { marDocumentToHtml } from "./htmlSerialize";
import { marDocumentFromMarkdown, marDocumentToMarkdown } from "./markdown";
import { marDocumentFromYaml, marDocumentToYaml } from "./yaml";

export const marDocumentFromJson = (value: string): MarDocument => {
  if (!value.trim()) return makeDocument();
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as MarDocument;
    }
    return makeDocument();
  } catch {
    return makeDocument();
  }
};

export const marDocumentFromContent = (
  value: MarDocument | string,
  contentType: MarContentType = "json",
): MarDocument => {
  if (typeof value !== "string") return value;
  if (contentType === "markdown") return marDocumentFromMarkdown(value);
  if (contentType === "html") return marDocumentFromHtml(value);
  if (contentType === "yaml") return marDocumentFromYaml(value);
  return marDocumentFromJson(value);
};

export const contentString = (value: MarDocument | string | null | undefined): string =>
  typeof value === "string" ? value : value ? JSON.stringify(value) : "";

export const marDocumentToJson = (doc: MarDocument, indent?: number): string => JSON.stringify(doc, null, indent);

export const marDocumentToContent = (doc: MarDocument, contentType: MarContentType = "json"): string => {
  if (contentType === "markdown") return marDocumentToMarkdown(doc);
  if (contentType === "html") return marDocumentToHtml(doc);
  if (contentType === "yaml") return marDocumentToYaml(doc);
  return JSON.stringify(doc);
};
