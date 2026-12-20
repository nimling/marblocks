import { describe, expect, it } from "vitest";
import { createBlockEditor } from "../engine/editor";
import type { MarDocument } from "../model/types";
import { marDocumentFromContent, marDocumentFromJson, marDocumentToJson } from "../serialize/json";
import { marDocumentFromMarkdown, marDocumentToMarkdown } from "./markdown";
import { marDocumentFromYaml, marDocumentToYaml } from "./yaml";

const SOURCE = `---
title: Release notes
day: 2024-01-23
tags:
  - news
  - docs
---

# Heading

:::tip Heads up
Inside
:::

:::details More
Hidden *text*
:::

::: video {"src":"https://x.test/a.mp4","name":"Clip"}
:::

Plain paragraph.`;

const kindIds = (doc: MarDocument, kind: string): string[] =>
  Object.values(doc.blocks)
    .filter((block) => block.kind === kind)
    .map((block) => block.id);

describe("markdown export of the front matter", () => {
  const doc = marDocumentFromMarkdown(SOURCE);

  it("writes it by default and leaves it out on request", () => {
    expect(marDocumentToMarkdown(doc).startsWith("---\ntitle: Release notes\n")).toBe(true);
    expect(marDocumentToMarkdown(doc, { frontmatter: false }).startsWith("# Heading")).toBe(true);
  });

  it("follows the export option of the document, and the call wins over it", () => {
    const quiet = { ...doc, options: { export: { frontmatter: false } } };
    expect(marDocumentToMarkdown(quiet).startsWith("# Heading")).toBe(true);
    expect(marDocumentToMarkdown(quiet, { frontmatter: true }).startsWith("---\n")).toBe(true);
  });
});

describe("markdown export of a block", () => {
  const doc = marDocumentFromMarkdown(SOURCE);

  it("keeps the form each kind has by itself when nothing is chosen", () => {
    const md = marDocumentToMarkdown(doc, { frontmatter: false });
    expect(md).toContain(":::tip Heads up\nInside\n:::");
    expect(md).toContain(":::details More");
  });

  it("writes the standard form", () => {
    const md = marDocumentToMarkdown(doc, {
      frontmatter: false,
      blocks: { callout: "standard", toggle: "standard", video: "standard" },
    });
    expect(md).toContain("> [!TIP]\n> Inside");
    expect(md).toContain("<details>\n<summary>More</summary>\n\nHidden *text*\n\n</details>");
    expect(md).toContain("[Clip](https://x.test/a.mp4)");
    expect(md).not.toContain(":::");
  });

  it("writes the custom form, the fenced form of a callout included", () => {
    const md = marDocumentToMarkdown(doc, { frontmatter: false, fence: "backtick", blocks: { callout: "custom" } });
    expect(md).toContain("```tip Heads up\nInside\n```");
  });

  it("writes a plain code block holding the custom form", () => {
    const md = marDocumentToMarkdown(doc, { frontmatter: false, blocks: { callout: "code" } });
    expect(md).toContain("```\n:::tip Heads up\nInside\n:::\n```");
    const back = marDocumentFromMarkdown(md);
    expect(kindIds(back, "callout")).toEqual([]);
    expect(kindIds(back, "codeBlock").length).toBe(1);
  });

  it("chooses a single block by its id, ahead of its kind", () => {
    const [id] = kindIds(doc, "callout");
    const md = marDocumentToMarkdown(doc, {
      frontmatter: false,
      blocks: { callout: "standard" },
      blockIds: { [id as string]: "code" },
    });
    expect(md).toContain("```\n:::tip Heads up");
    expect(md).not.toContain("> [!TIP]");
  });

  it("takes the form of a kind from the options of the document", () => {
    const md = marDocumentToMarkdown(
      { ...doc, options: { export: { blocks: { callout: "standard" } } } },
      { frontmatter: false },
    );
    expect(md).toContain("> [!TIP]");
  });

  it("applies the form to blocks nested in another block", () => {
    const nested = marDocumentFromMarkdown("::::details Outer\n:::tip Inner\nText\n:::\n::::");
    const md = marDocumentToMarkdown(nested, { blocks: { callout: "standard" } });
    expect(md).toContain("> [!TIP]\n> Text");
  });
});

describe("a document as JSON and YAML", () => {
  const withOptions = (): MarDocument => ({
    ...marDocumentFromMarkdown(SOURCE),
    options: {
      render: { frontmatter: true },
      properties: { owner: "Ada", limits: { max: 3 } },
      css: { class: "host-doc", variables: { "--host-accent": "red" } },
      export: { frontmatter: false, blocks: { callout: "standard" } },
    },
  });
  const plain = (doc: MarDocument): unknown => JSON.parse(JSON.stringify(doc));

  it("round trips through JSON", () => {
    const doc = withOptions();
    expect(marDocumentFromJson(marDocumentToJson(doc))).toEqual(plain(doc));
    expect(marDocumentFromJson(marDocumentToJson(doc, 2))).toEqual(plain(doc));
  });

  it("round trips through YAML, dates and numbers like strings included", () => {
    const doc = withOptions();
    doc.frontmatter.push({ key: "code", value: "0123" }, { key: "flag", value: "true" });
    const yaml = marDocumentToYaml(doc);
    expect(yaml).toContain("owner: Ada");
    expect(marDocumentFromYaml(yaml)).toEqual(plain(doc));
  });

  it("reads an empty or broken text as an empty document", () => {
    expect(marDocumentFromYaml("").root).toEqual([]);
    expect(marDocumentFromYaml("- a\n- b").root).toEqual([]);
    expect(marDocumentFromYaml("a: [").root).toEqual([]);
  });

  it("loads a document by content type", () => {
    const doc = withOptions();
    expect(marDocumentFromContent(marDocumentToYaml(doc), "yaml")).toEqual(plain(doc));
    expect(marDocumentFromContent(marDocumentToJson(doc), "json")).toEqual(plain(doc));
  });

  it("is what an engine of that content type reads and gives back", () => {
    const doc = withOptions();
    const engine = createBlockEditor({ contentType: "yaml", content: marDocumentToYaml(doc) });
    expect(engine.doc.value.options).toEqual(doc.options);
    expect(engine.doc.value.frontmatter).toEqual(doc.frontmatter);
    expect(marDocumentFromYaml(engine.getValue()).options).toEqual(doc.options);
    expect(marDocumentFromYaml(engine.getContent("yaml")).root).toEqual(engine.doc.value.root);
  });
});
