import { CORE_SCHEMA, DUMP_SCHEMA, Schema, dump, load, realMapTag, timestampTag } from "js-yaml";
import type { MarDocument } from "../model/types";
import { makeDocument } from "../model/schema";
import { canonicalKinds } from "../model/normalize";

export const YAML_LOAD_SCHEMA = CORE_SCHEMA.withTags(realMapTag);
export const YAML_DUMP_SCHEMA = new Schema(DUMP_SCHEMA.tags.filter((tag) => tag !== timestampTag)).withTags(
  realMapTag,
);

export const marDocumentToYaml = (doc: MarDocument): string =>
  dump(JSON.parse(JSON.stringify(doc)), { indent: 2, schema: YAML_DUMP_SCHEMA });

export const marDocumentFromYaml = (value: string): MarDocument => {
  if (!value.trim()) return makeDocument();
  try {
    const parsed: unknown = load(value, { schema: CORE_SCHEMA });
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? canonicalKinds(parsed as MarDocument) : makeDocument();
  } catch {
    return makeDocument();
  }
};
