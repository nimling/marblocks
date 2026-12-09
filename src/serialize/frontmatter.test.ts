import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { applyDocDiff } from "../collab/diff";
import { docToY, yToDoc } from "../collab/yDoc";
import { makeDocument } from "../model/schema";
import type { FrontmatterEntry, MarBlock, MarDocument } from "../model/types";
import { setFrontmatter } from "../ops/blocks";
import { marBlocksFromMarkdown, marDocumentFromMarkdown, marDocumentToMarkdown } from "./markdown";

const kindsOf = (doc: MarDocument): string[] =>
  doc.root.map((id) => (doc.blocks[id] as MarBlock).kind);

const withFrontmatter = `---
title: Release notes
count: 3
ratio: 1.5
draft: false
owner: null
tags:
  - news
  - docs
meta:
  author: Ada
  review:
    done: true
date: 2024-01-23
---

# Heading

Body paragraph.`;

describe("frontmatter parse", () => {
  it("keeps each YAML type and the file order", () => {
    const doc = marDocumentFromMarkdown(withFrontmatter);
    expect(doc.frontmatter).toEqual([
      { key: "title", value: "Release notes" },
      { key: "count", value: 3 },
      { key: "ratio", value: 1.5 },
      { key: "draft", value: false },
      { key: "owner", value: null },
      { key: "tags", value: ["news", "docs"] },
      { key: "meta", value: { author: "Ada", review: { done: true } } },
      { key: "date", value: "2024-01-23" },
    ]);
  });

  it("keeps a date and a timestamp as their original text", () => {
    const doc = marDocumentFromMarkdown("---\nday: 2024-01-23\nat: 2024-01-23T10:30:00Z\n---\n\ntext");
    expect(doc.frontmatter).toEqual([
      { key: "day", value: "2024-01-23" },
      { key: "at", value: "2024-01-23T10:30:00Z" },
    ]);
  });

  it("parses the blocks after the frontmatter", () => {
    const doc = marDocumentFromMarkdown(withFrontmatter);
    expect(kindsOf(doc)).toEqual(kindsOf(marDocumentFromMarkdown("# Heading\n\nBody paragraph.")));
    expect(kindsOf(doc).length).toBe(2);
  });

  it("closes on a line of three dots", () => {
    const doc = marDocumentFromMarkdown("---\ntitle: Dots\n...\n\ntext");
    expect(doc.frontmatter).toEqual([{ key: "title", value: "Dots" }]);
    expect(doc.root.length).toBe(1);
  });

  it("reads a BOM and CRLF line endings", () => {
    const doc = marDocumentFromMarkdown("\uFEFF---\r\ntitle: Windows\r\ncount: 2\r\n---\r\n\r\ntext");
    expect(doc.frontmatter).toEqual([
      { key: "title", value: "Windows" },
      { key: "count", value: 2 },
    ]);
    expect(doc.root.length).toBe(1);
  });
});

describe("frontmatter round trip", () => {
  it("writes back the markdown it was read from, a plain date and a quoted 'true' included", () => {
    const md = `---
title: Release notes
date: 2024-01-23
flag: 'true'
num: '123'
nothing: 'null'
count: 3
tags:
  - news
  - docs
meta:
  author: Ada
---

# Heading

Body paragraph.`;
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(md))).toBe(md);
  });

  it("keeps a long value on one line", () => {
    const summary =
      "Feriedager, bonusuka, helligdager, permisjoner og hva du gjør når du eller barna dine er syke.";
    const md = `---\ntitle: Ferie og fravær\nsummary: ${summary}\n---\n\nBody.`;
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(md))).toBe(md);
  });

  it("writes nothing for empty frontmatter", () => {
    const doc = marDocumentFromMarkdown("# Heading\n\nBody.");
    expect(doc.frontmatter).toEqual([]);
    expect(marDocumentToMarkdown(doc)).toBe("# Heading\n\nBody.");
  });
});

describe("text that is not frontmatter", () => {
  const body = "text";
  const cases: Array<[string, string]> = [
    ["a blank body between the rules", "---\n\ntext\n---"],
    ["an empty body between the rules", "---\n---"],
    ["invalid YAML", "---\nnot: [valid\n---\n\ntext"],
    ["duplicate keys", "---\na: 1\na: 2\n---\n\ntext"],
    ["a scalar instead of a mapping", "---\njust text\n---\n\ntext"],
    ["no closing line", "---\ntitle: Open\n\ntext"],
    ["text before the opening line", "intro\n\n---\ntitle: Late\n---\n\ntext"],
  ];

  it.each(cases)("%s leaves frontmatter empty", (_name, md) => {
    expect(marDocumentFromMarkdown(md).frontmatter).toEqual([]);
  });

  it("keeps a leading rule a horizontalRule", () => {
    const doc = marDocumentFromMarkdown(`---\n\n${body}\n---`);
    expect(kindsOf(doc)[0]).toBe("horizontalRule");
    expect(kindsOf(doc)).toContain("horizontalRule");
    expect(marDocumentFromMarkdown("---\n---").root.length).toBe(2);
  });

  it("gives a document without frontmatter the same roots as before", () => {
    const doc = marDocumentFromMarkdown("# Heading\n\nBody.");
    expect(doc.frontmatter).toEqual([]);
    expect(kindsOf(doc)).toEqual(["heading", "paragraph"]);
  });
});

describe("marBlocksFromMarkdown", () => {
  it("ignores frontmatter", () => {
    const doc = marBlocksFromMarkdown(withFrontmatter);
    expect(doc.frontmatter).toEqual([]);
    expect(kindsOf(doc)).toEqual(kindsOf(marDocumentFromMarkdown("# Heading\n\nBody paragraph.")));
  });
});

const entries: FrontmatterEntry[] = [
  { key: "title", value: "Release notes" },
  { key: "count", value: 3 },
  { key: "tags", value: ["news", "docs"] },
  { key: "meta", value: { author: "Ada" } },
];

const yArrays = () => {
  const ydoc = new Y.Doc();
  return {
    root: ydoc.getArray<Y.Map<unknown>>("body"),
    frontmatter: ydoc.getArray<Y.Map<unknown>>("body.frontmatter"),
  };
};

describe("frontmatter in the Y doc", () => {
  it("returns the same frontmatter in order after docToY and yToDoc", () => {
    const doc = { ...marDocumentFromMarkdown("# Heading\n\nBody."), frontmatter: entries };
    const { root, frontmatter } = yArrays();
    docToY(doc, root, frontmatter);
    const back = yToDoc(root, frontmatter);
    expect(back.frontmatter).toEqual(entries);
    expect(back.root.length).toBe(2);
  });

  it("replaces the Y entries when applyDocDiff gets a changed frontmatter", () => {
    const prev = { ...marDocumentFromMarkdown("# Heading\n\nBody."), frontmatter: entries };
    const nextEntries: FrontmatterEntry[] = [
      { key: "title", value: "Renamed" },
      { key: "draft", value: true },
    ];
    const next: MarDocument = { ...prev, frontmatter: nextEntries };
    const { root, frontmatter } = yArrays();
    docToY(prev, root, frontmatter);
    applyDocDiff(root, frontmatter, prev, next);
    expect(yToDoc(root, frontmatter).frontmatter).toEqual(nextEntries);
    expect(frontmatter.length).toBe(2);
  });

  it("leaves the Y entries alone when the frontmatter is unchanged", () => {
    const prev = { ...marDocumentFromMarkdown("text"), frontmatter: entries };
    const { root, frontmatter } = yArrays();
    docToY(prev, root, frontmatter);
    applyDocDiff(root, frontmatter, prev, { ...prev });
    expect(yToDoc(root, frontmatter).frontmatter).toEqual(entries);
  });
});

describe("setFrontmatter", () => {
  it("sets the entries and leaves root and blocks untouched", () => {
    const doc = marDocumentFromMarkdown("# Heading\n\nBody.");
    const result = setFrontmatter(doc, entries).doc;
    expect(result.frontmatter).toEqual(entries);
    expect(result.root).toEqual(doc.root);
    expect(result.blocks).toEqual(doc.blocks);
    expect(doc.frontmatter).toEqual([]);
  });

  it("clears the entries with an empty list", () => {
    const doc = { ...makeDocument(), frontmatter: entries };
    expect(setFrontmatter(doc, []).doc.frontmatter).toEqual([]);
  });
});
