import type { MarFormat } from "../index";
import { registerBlockPlugin } from "../../plugins";
import { marBlocksFromHtml, marDocumentFromHtml } from "../htmlParse";
import { marDocumentToHtml } from "../htmlSerialize";

export * from "../htmlParse";
export * from "../htmlSerialize";

export const htmlFormat: MarFormat = {
  name: "html",
  label: "HTML",
  extension: "html",
  mime: "text/html",
  read: marDocumentFromHtml,
  write: marDocumentToHtml,
  readBlocks: (text, into) => marBlocksFromHtml(text, into),
  blockPlugin: registerBlockPlugin,
};

export default htmlFormat;
