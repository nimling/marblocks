import { standardPlugin } from "../plugins/standard";
import { optionalAttr, passAttr } from "../plugins/attrs";

export interface AttrSpec {
  name: string;
  parse: (el: HTMLElement) => unknown;
  render: (value: unknown) => Record<string, string> | null;
}

export interface BlockSpec {
  type: string;
  tag: string;
  dataType?: string;
  attrs: AttrSpec[];
  /** The attribute that holds every option of the block as JSON, for a kind whose options are open ended. */
  optionsAttr?: string;
}

export const blockSpecs: BlockSpec[] = [...(standardPlugin.html ?? [])];

export const mentionAttrs: AttrSpec[] = [
  passAttr("id", "data-id"),
  passAttr("label", "data-label"),
  optionalAttr("icon", "data-icon"),
  optionalAttr("type", "data-mtype"),
  optionalAttr("href", "data-href"),
  optionalAttr("preview", "data-preview"),
  optionalAttr("image", "data-image"),
];

export const specByType = new Map(blockSpecs.map((s) => [s.type, s]));

const taggedKind = (spec: BlockSpec): boolean => !spec.dataType && spec.tag !== "h" && spec.tag !== "div";

export const kindByTag = new Map(
  blockSpecs.filter(taggedKind).map((spec) => [spec.tag, spec.type] as const),
);

export const kindByDataType = new Map(
  blockSpecs.filter((spec) => !!spec.dataType).map((spec) => [`${spec.tag}|${spec.dataType}`, spec.type] as const),
);

/** Adds the HTML form of a block kind, read back by the HTML parser and drawn by every entry. */
export const registerBlockSpec = (spec: BlockSpec): void => {
  blockSpecs.push(spec);
  specByType.set(spec.type, spec);
  if (taggedKind(spec)) kindByTag.set(spec.tag, spec.type);
  if (spec.dataType) kindByDataType.set(`${spec.tag}|${spec.dataType}`, spec.type);
};
