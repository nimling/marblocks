import { describe, expect, it } from "vitest";
import { childIds } from "../model/tree";
import type { BlockId, MarBlock, MarDocument } from "../model/types";
import { marBlockToMarkdown, marDocumentFromMarkdown, marDocumentToMarkdown } from "./markdown";

const shape = (doc: MarDocument, ids: BlockId[] = doc.root): unknown[] =>
  ids.map((id) => {
    const block = doc.blocks[id] as MarBlock;
    return {
      kind: block.kind,
      options: block.options,
      content: Array.isArray(block.content) ? block.content : shape(doc, childIds(block)),
    };
  });

const kindsOf = (doc: MarDocument): string[] =>
  doc.root.map((id) => (doc.blocks[id] as MarBlock).kind);

const firstBlock = (doc: MarDocument): MarBlock => doc.blocks[doc.root[0] as string] as MarBlock;

const colonToggle = `:::toggle {"open":true,"summary":"More","background":true}
Hidden **text**
:::`;

const backtickToggle = `\`\`\`toggle {"open":true,"summary":"More","background":true}
Hidden **text**
\`\`\``;

const features = `::::features {"columns":3}
:::feature {"icon":"/icons/fast.svg","title":"Fast","link":"/fast"}
Builds in **seconds**.
:::

:::feature {"icon":"/icons/small.svg","title":"Small"}
Ships less.
:::
::::`;

const actions = `:::actions {"align":"start"}
[Get started](/get-started){"variant":"primary"}
[GitHub](https://github.com/nimling/marblocks){"variant":"secondary"}
[Plain](/plain)
:::`;

describe("colon fenced markdown", () => {
  it("reads a colon fence as the block kind with its json options and children", () => {
    const doc = marDocumentFromMarkdown(colonToggle);
    const toggle = firstBlock(doc);
    expect(toggle.kind).toBe("toggle");
    expect(toggle.options).toEqual({ open: true, summary: "More", background: true });
    expect(shape(doc, childIds(toggle))).toEqual([
      {
        kind: "paragraph",
        options: { align: "left", width: "full", wrap: "wrap", padTop: "none" },
        content: [{ insert: "Hidden " }, { insert: "text", marks: { bold: true } }],
      },
    ]);
  });

  it("writes a colon fenced document back as it was read", () => {
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(colonToggle))).toBe(colonToggle);
  });

  it("keeps the body of an unknown colon kind as blocks in its place", () => {
    const doc = marDocumentFromMarkdown("Before\n\n:::tip\nSome *text*\n\n- one\n:::\n\nAfter");
    expect(kindsOf(doc)).toEqual(["paragraph", "paragraph", "bulletList", "paragraph"]);
    expect(marDocumentToMarkdown(doc)).toBe("Before\n\nSome *text*\n\n- one\n\nAfter");
  });

  it("closes a colon fence only on a colon run at least as long", () => {
    const doc = marDocumentFromMarkdown(":::::toggle\n```\n:::\n```\n:::::");
    const toggle = firstBlock(doc);
    expect(kindsOf(doc)).toEqual(["toggle"]);
    expect(shape(doc, childIds(toggle))).toEqual([
      {
        kind: "codeBlock",
        options: { language: "plaintext", lineNumbers: true, lineWrap: false },
        content: [{ insert: ":::" }],
      },
    ]);
  });
});

describe("backtick fenced markdown", () => {
  it("reads a backtick fence into the same blocks as the colon fence", () => {
    expect(shape(marDocumentFromMarkdown(backtickToggle))).toEqual(
      shape(marDocumentFromMarkdown(colonToggle)),
    );
  });

  it("keeps an unknown backtick kind a code block in that language", () => {
    const block = firstBlock(marDocumentFromMarkdown("```tip\nSome *text*\n```"));
    expect(block.kind).toBe("codeBlock");
    expect(block.options.language).toBe("tip");
    expect(block.content).toEqual([{ insert: "Some *text*" }]);
  });

  it("writes a backtick fenced document back as it was read with the backtick fence", () => {
    const doc = marDocumentFromMarkdown(backtickToggle);
    expect(marDocumentToMarkdown(doc, { fence: "backtick" })).toBe(backtickToggle);
  });
});

describe("features and feature markdown", () => {
  it("reads nested features into a features block of feature cards", () => {
    const doc = marDocumentFromMarkdown(features);
    const grid = firstBlock(doc);
    expect(grid.kind).toBe("features");
    expect(grid.options).toEqual({ columns: 3 });
    const cards = childIds(grid).map((id) => doc.blocks[id] as MarBlock);
    expect(cards.map((card) => card.kind)).toEqual(["feature", "feature"]);
    expect(cards[0]?.options).toEqual({ icon: "/icons/fast.svg", title: "Fast", link: "/fast" });
    expect(cards[1]?.options).toEqual({ icon: "/icons/small.svg", title: "Small" });
    expect(shape(doc, childIds(cards[1] as MarBlock))).toEqual([
      {
        kind: "paragraph",
        options: { align: "left", width: "full", wrap: "wrap", padTop: "none" },
        content: [{ insert: "Ships less." }],
      },
    ]);
  });

  it("writes nested features back with the longer outer fence", () => {
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(features))).toBe(features);
  });
});

describe("actions markdown", () => {
  it("reads each link line with its json into an item", () => {
    const block = firstBlock(marDocumentFromMarkdown(actions));
    expect(block.kind).toBe("actions");
    expect(block.options).toEqual({
      align: "start",
      items: [
        { text: "Get started", link: "/get-started", variant: "primary" },
        { text: "GitHub", link: "https://github.com/nimling/marblocks", variant: "secondary" },
        { text: "Plain", link: "/plain" },
      ],
    });
  });

  it("writes the items back as link lines with their json", () => {
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(actions))).toBe(actions);
  });

  it("writes no info for actions without options", () => {
    const md = ":::actions\n[Home](/)\n:::";
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(md))).toBe(md);
  });
});

describe("markdown fence setting", () => {
  const backtickFeatures = `\`\`\`\`features {"columns":3}
\`\`\`feature {"icon":"/icons/fast.svg","title":"Fast","link":"/fast"}
Builds in **seconds**.
\`\`\`

\`\`\`feature {"icon":"/icons/small.svg","title":"Small"}
Ships less.
\`\`\`
\`\`\`\``;

  it("writes colon fences by default and backtick fences when asked", () => {
    const doc = marDocumentFromMarkdown(features);
    expect(marDocumentToMarkdown(doc, { fence: "colon" })).toBe(features);
    expect(marDocumentToMarkdown(doc, { fence: "backtick" })).toBe(backtickFeatures);
    expect(marBlockToMarkdown(firstBlock(doc), doc, { fence: "backtick" })).toBe(backtickFeatures);
  });

  it("reads both settings back into the same blocks", () => {
    const doc = marDocumentFromMarkdown(features);
    expect(shape(marDocumentFromMarkdown(marDocumentToMarkdown(doc, { fence: "backtick" })))).toEqual(
      shape(doc),
    );
  });

  it("keeps a code block on backticks under the colon setting", () => {
    const md = ':::toggle {"open":true,"summary":"","background":true}\n```js\nconst a = 1;\n```\n:::';
    const doc = marDocumentFromMarkdown(md);
    expect(marDocumentToMarkdown(doc)).toBe(md);
    expect(marDocumentToMarkdown(doc, { fence: "backtick" })).toBe(
      '````toggle {"open":true,"summary":"","background":true}\n```js\nconst a = 1;\n```\n````',
    );
  });
});
