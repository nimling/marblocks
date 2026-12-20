import type { MarFormat } from "../index";
import { registerBlockPlugin } from "../../plugins";
import { marDocumentFromYaml, marDocumentToYaml } from "../yaml";

export * from "../yaml";

export const yamlFormat: MarFormat = {
  name: "yaml",
  label: "YAML",
  extension: "yaml",
  mime: "application/yaml",
  read: marDocumentFromYaml,
  write: marDocumentToYaml,
  blockPlugin: registerBlockPlugin,
};

export default yamlFormat;
