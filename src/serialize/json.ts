import type { MarContentType, MarDocument } from "../model/types";
import { makeDocument } from "../model/schema";
import { canonicalKinds } from "../model/normalize";
import { requireFormat } from "../formats";

export const marDocumentFromJson = (value: string): MarDocument => {
  if (!value.trim()) return makeDocument();
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return canonicalKinds(parsed as MarDocument);
    }
    return makeDocument();
  } catch {
    return makeDocument();
  }
};

/** A document from a value: an object is the document, a string is read as the content type, which is JSON or a registered format. */
export const marDocumentFromContent = (
  value: MarDocument | string,
  contentType: MarContentType = "json",
): MarDocument => {
  if (typeof value !== "string") return value;
  if (contentType === "json") return marDocumentFromJson(value);
  return requireFormat(contentType, "read")(value);
};

export const contentString = (value: MarDocument | string | null | undefined): string =>
  typeof value === "string" ? value : value ? JSON.stringify(value) : "";

export const marDocumentToJson = (doc: MarDocument, indent?: number): string => JSON.stringify(doc, null, indent);

/** A document as text in the content type, which is JSON or a registered format. */
export const marDocumentToContent = (
  doc: MarDocument,
  contentType: MarContentType = "json",
  options?: Record<string, unknown>,
): string => (contentType === "json" ? JSON.stringify(doc) : requireFormat(contentType, "write")(doc, options));
