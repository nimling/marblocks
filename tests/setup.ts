import { registerFormat } from "@/formats";
import emailFormat from "@/formats/plugins/email";
import htmlFormat from "@/formats/plugins/html";
import markdownFormat from "@/formats/plugins/markdown";
import yamlFormat from "@/formats/plugins/yaml";

for (const format of [markdownFormat, yamlFormat, htmlFormat, emailFormat]) registerFormat(format);
