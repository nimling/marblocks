import type { MarFormat } from "../index";
import { registerBlockPlugin } from "../../plugins";
import { marDocumentToEmailHtml, registerEmailWriters, type MarEmailOptions } from "../emailSerialize";

export * from "../emailSerialize";

export const emailFormat: MarFormat<MarEmailOptions> = {
  name: "email",
  label: "Email",
  extension: "html",
  mime: "text/html",
  write: (doc, options) => marDocumentToEmailHtml(doc, options),
  blockPlugin: (plugin) => {
    registerBlockPlugin(plugin);
    registerEmailWriters(plugin);
  },
};

export default emailFormat;
