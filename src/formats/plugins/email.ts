import type { MarFormat } from "../index";
import { registerBlockPlugin } from "../../plugins";
import { marDocumentToEmailHtml, type MarEmailOptions } from "../emailSerialize";

export * from "../emailSerialize";

export const emailFormat: MarFormat<MarEmailOptions> = {
  name: "email",
  label: "Email",
  extension: "html",
  mime: "text/html",
  write: (doc, options) => marDocumentToEmailHtml(doc, options),
  blockPlugin: registerBlockPlugin,
};

export default emailFormat;
