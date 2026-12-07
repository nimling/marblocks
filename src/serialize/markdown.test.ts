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
    const md = ':::section {"heading":"Intro","key":"intro"}\nHidden **text**\n:::';
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(md))).toBe(md);
  });

  it("keeps the body of an unknown colon kind as blocks in its place", () => {
    const doc = marDocumentFromMarkdown("Before\n\n:::aside\nSome *text*\n\n- one\n:::\n\nAfter");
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
    const block = firstBlock(marDocumentFromMarkdown("```aside\nSome *text*\n```"));
    expect(block.kind).toBe("codeBlock");
    expect(block.options.language).toBe("aside");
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
    const md = ":::details\n```js\nconst a = 1;\n```\n:::";
    const doc = marDocumentFromMarkdown(md);
    expect(marDocumentToMarkdown(doc)).toBe(md);
    expect(marDocumentToMarkdown(doc, { fence: "backtick" })).toBe(
      '````toggle {"open":true,"summary":"","background":true}\n```js\nconst a = 1;\n```\n````',
    );
  });
});

const calloutTypes = [
  "tip",
  "note",
  "warning",
  "info",
  "check",
  "abstract",
  "success",
  "question",
  "failure",
  "danger",
  "bug",
  "example",
  "quote",
];

describe("callout markdown", () => {
  it.each(calloutTypes)("reads :::%s as a callout, writes it back as the same fence, and as an alert with backticks", (type) => {
    const doc = marDocumentFromMarkdown(`:::${type}\nMind the gap.\n:::`);
    const block = firstBlock(doc);
    expect(block.kind).toBe("callout");
    expect(block.options).toEqual({ variant: type, icon: "info" });
    const md = marDocumentToMarkdown(doc);
    expect(md).toBe(`:::${type}\nMind the gap.\n:::`);
    expect(marDocumentToMarkdown(doc, { fence: "backtick" })).toBe(`> [!${type.toUpperCase()}]\n> Mind the gap.`);
    expect(shape(marDocumentFromMarkdown(md))).toEqual(shape(doc));
  });

  it("reads a title and the collapsible and open flags and writes them back", () => {
    const md = ':::warning Careful now {"collapsible":true,"open":true}\nMind the gap.\n:::';
    const doc = marDocumentFromMarkdown(md);
    expect(firstBlock(doc).options).toEqual({
      variant: "warning",
      icon: "info",
      title: "Careful now",
      collapsible: true,
      open: true,
    });
    expect(marDocumentToMarkdown(doc)).toBe(md);
  });

  it("keeps an empty title and an inline placement", () => {
    const md = ':::tip "" {"inline":"end"}\nShort.\n:::';
    const doc = marDocumentFromMarkdown(md);
    expect(firstBlock(doc).options).toEqual({ variant: "tip", icon: "info", title: "", inline: "end" });
    expect(marDocumentToMarkdown(doc)).toBe(md);
  });

  it("writes a titled callout with the backtick fence when asked and reads it back", () => {
    const doc = marDocumentFromMarkdown(":::note Read this\nBody.\n:::");
    const md = marDocumentToMarkdown(doc, { fence: "backtick" });
    expect(md).toBe("```note Read this\nBody.\n```");
    expect(shape(marDocumentFromMarkdown(md))).toEqual(shape(doc));
  });

  it("reads the alert form into the same callout as the colon form", () => {
    expect(shape(marDocumentFromMarkdown("> [!TIP]\n> Mind the gap."))).toEqual(
      shape(marDocumentFromMarkdown(":::tip\nMind the gap.\n:::")),
    );
  });
});

describe("details markdown", () => {
  const details = ":::details More\nHidden **text**\n:::";

  it("reads details as a toggle with the title as summary", () => {
    expect(shape(marDocumentFromMarkdown(details))).toEqual(shape(marDocumentFromMarkdown(colonToggle)));
  });

  it("writes a toggle as details under the colon setting", () => {
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(details))).toBe(details);
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(colonToggle))).toBe(details);
  });

  it("writes a toggle as a toggle fence under the backtick setting", () => {
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(details), { fence: "backtick" })).toBe(
      backtickToggle,
    );
  });
});

describe("cards markdown", () => {
  const cards = ":::cards\n[Guide](/guide)\n\n[Reference](/reference)\n:::";

  it("reads cards into a cards block around its content", () => {
    const doc = marDocumentFromMarkdown(cards);
    const block = firstBlock(doc);
    expect(block.kind).toBe("cards");
    expect(block.options).toEqual({});
    expect(childIds(block).map((id) => (doc.blocks[id] as MarBlock).kind)).toEqual([
      "paragraph",
      "paragraph",
    ]);
  });

  it("writes cards back as it was read", () => {
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(cards))).toBe(cards);
  });
});

describe("code-group markdown", () => {
  const group = ':::code-group\n```js {"title":"config.js"}\nexport default {};\n```\n\n```ts\nconst a = 1;\n```\n:::';

  it("reads a code-group into a codeGroup of code blocks with their titles", () => {
    const doc = marDocumentFromMarkdown(group);
    const block = firstBlock(doc);
    expect(block.kind).toBe("codeGroup");
    expect(shape(doc, childIds(block))).toEqual([
      {
        kind: "codeBlock",
        options: { language: "js", lineNumbers: true, lineWrap: false, title: "config.js" },
        content: [{ insert: "export default {};" }],
      },
      {
        kind: "codeBlock",
        options: { language: "ts", lineNumbers: true, lineWrap: false },
        content: [{ insert: "const a = 1;" }],
      },
    ]);
  });

  it("writes a code-group back as it was read, and with backticks when asked", () => {
    const doc = marDocumentFromMarkdown(group);
    expect(marDocumentToMarkdown(doc)).toBe(group);
    const md = marDocumentToMarkdown(doc, { fence: "backtick" });
    expect(md.split("\n")[0]).toBe("````code-group");
    expect(shape(marDocumentFromMarkdown(md))).toEqual(shape(doc));
  });
});

describe("tabs markdown", () => {
  const tabs = ':::tabs {"linked":true}\n::tab npm\n\nnpm install\n\n::tab pnpm\n\npnpm add\n:::';

  it("reads each ::tab marker into a tab with its label", () => {
    const doc = marDocumentFromMarkdown(tabs);
    const block = firstBlock(doc);
    expect(block.kind).toBe("tabs");
    expect(block.options).toEqual({ linked: true });
    const panels = childIds(block).map((id) => doc.blocks[id] as MarBlock);
    expect(panels.map((tab) => [tab.kind, tab.options])).toEqual([
      ["tab", { label: "npm" }],
      ["tab", { label: "pnpm" }],
    ]);
    expect(shape(doc, childIds(panels[1] as MarBlock))).toEqual([
      {
        kind: "paragraph",
        options: { align: "left", width: "full", wrap: "wrap", padTop: "none" },
        content: [{ insert: "pnpm add" }],
      },
    ]);
  });

  it("writes tabs back as it was read", () => {
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(tabs))).toBe(tabs);
  });

  it("reads a marker with its content on the next line the same way", () => {
    const compact = ':::tabs {"linked":true}\n::tab npm\nnpm install\n\n::tab pnpm\npnpm add\n:::';
    expect(shape(marDocumentFromMarkdown(compact))).toEqual(shape(marDocumentFromMarkdown(tabs)));
  });

  it("leaves a ::tab line inside a code block alone", () => {
    const doc = marDocumentFromMarkdown(":::tabs\n::tab One\n\n```plaintext\n::tab Two\n```\n:::");
    const panels = childIds(firstBlock(doc));
    expect(panels).toHaveLength(1);
    expect(marDocumentToMarkdown(doc)).toBe(":::tabs\n::tab One\n\n```plaintext\n::tab Two\n```\n:::");
  });
});

describe("component markdown", () => {
  it("reads a component by name and writes it back by name", () => {
    const md = ":::component Button\n:::";
    const doc = marDocumentFromMarkdown(md);
    expect(firstBlock(doc).kind).toBe("component");
    expect(firstBlock(doc).options).toEqual({ component: "Button" });
    expect(marDocumentToMarkdown(doc)).toBe(md);
  });

  it("keeps the json data of a component", () => {
    const md = ':::component {"system":"mar","component":"Button","props":{"label":"Go"}}\n:::';
    const doc = marDocumentFromMarkdown(md);
    expect(firstBlock(doc).options).toEqual({
      system: "mar",
      component: "Button",
      props: { label: "Go" },
    });
    expect(marDocumentToMarkdown(doc)).toBe(md);
  });
});

const inlineOf = (md: string, options?: Parameters<typeof marDocumentFromMarkdown>[1]): unknown =>
  firstBlock(marDocumentFromMarkdown(md, options)).content;

describe("regular markdown inline", () => {
  it("reads underscore emphasis and leaves an underscore inside a word alone", () => {
    expect(inlineOf("_em_ and __strong__ and snake_case_name")).toEqual([
      { insert: "em", marks: { italic: true } },
      { insert: " and " },
      { insert: "strong", marks: { bold: true } },
      { insert: " and snake_case_name" },
    ]);
  });

  it("reads marks nested in marks and in a link", () => {
    expect(inlineOf("**bold *both* bold** and [a **b**](/x)")).toEqual([
      { insert: "bold ", marks: { bold: true } },
      { insert: "both", marks: { bold: true, italic: true } },
      { insert: " bold", marks: { bold: true } },
      { insert: " and " },
      { insert: "a ", marks: { link: { href: "/x" } } },
      { insert: "b", marks: { link: { href: "/x" }, bold: true } },
    ]);
  });

  it("reads three marks as bold and italic", () => {
    expect(inlineOf("***both***")).toEqual([{ insert: "both", marks: { bold: true, italic: true } }]);
  });

  it("reads a backslash escape as the literal character", () => {
    expect(inlineOf("\\*not em\\* and \\[x\\](y) and a\\b")).toEqual([
      { insert: "*not em* and [x](y) and a\\b" },
    ]);
  });

  it("keeps marks out of a code span", () => {
    expect(inlineOf("`a *b* c` and ``a ` b``")).toEqual([
      { insert: "a *b* c", marks: { code: true } },
      { insert: " and " },
      { insert: "a ` b", marks: { code: true } },
    ]);
  });

  it("reads an angle autolink, a bare url and a mail address as links", () => {
    expect(inlineOf("<https://nim.io> see https://nim.io/a. and <a@nim.io>")).toEqual([
      { insert: "https://nim.io", marks: { link: { href: "https://nim.io" } } },
      { insert: " see " },
      { insert: "https://nim.io/a", marks: { link: { href: "https://nim.io/a" } } },
      { insert: ". and " },
      { insert: "a@nim.io", marks: { link: { href: "mailto:a@nim.io" } } },
    ]);
  });

  it("reads a reference link through its definition and drops the definition line", () => {
    const doc = marDocumentFromMarkdown('[text][ref] and [Ref] and [text][]\n\n[ref]: https://nim.io "T"\n[text]: /t');
    expect(kindsOf(doc)).toEqual(["paragraph"]);
    expect(firstBlock(doc).content).toEqual([
      { insert: "text", marks: { link: { href: "https://nim.io" } } },
      { insert: " and " },
      { insert: "Ref", marks: { link: { href: "https://nim.io" } } },
      { insert: " and " },
      { insert: "text", marks: { link: { href: "/t" } } },
    ]);
  });

  it("leaves a bracket with no definition as text", () => {
    expect(inlineOf("a [b] c and note[^1]")).toEqual([{ insert: "a [b] c and note[^1]" }]);
  });

  it("reads the inline html marks and a br", () => {
    expect(inlineOf('<b>b</b> <i>i</i> <del>d</del> <code>c*</code> <a href="/x">l</a><br>n <kbd>K</kbd>')).toEqual([
      { insert: "b", marks: { bold: true } },
      { insert: " " },
      { insert: "i", marks: { italic: true } },
      { insert: " " },
      { insert: "d", marks: { strike: true } },
      { insert: " " },
      { insert: "c*", marks: { code: true } },
      { insert: " " },
      { insert: "l", marks: { link: { href: "/x" } } },
      { insert: { ref: "break" } },
      { insert: "n <kbd>K</kbd>" },
    ]);
  });

  it("reads an image with a title and a linked image", () => {
    expect(inlineOf('see ![alt](a.png "title") and [![b](b.png)](/go)')).toEqual([
      { insert: "see " },
      { insert: { ref: "image" }, attrs: { src: "a.png", alt: "alt", href: "" } },
      { insert: " and " },
      { insert: { ref: "image" }, attrs: { src: "b.png", alt: "b", href: "/go" } },
    ]);
  });

  it("keeps a mention link a mention", () => {
    expect(inlineOf('[@Ada](/people/1 "employee")')).toEqual([
      { insert: { ref: "mention" }, attrs: { id: "", label: "Ada", href: "/people/1", type: "employee" } },
    ]);
  });
});

describe("regular markdown blocks", () => {
  it("joins the lines of a paragraph and reads both hard breaks", () => {
    const doc = marDocumentFromMarkdown("one\ntwo  \nthree\\\nfour\n\nnext");
    expect(kindsOf(doc)).toEqual(["paragraph", "paragraph"]);
    expect(firstBlock(doc).content).toEqual([
      { insert: "one two" },
      { insert: { ref: "break" } },
      { insert: "three" },
      { insert: { ref: "break" } },
      { insert: "four" },
    ]);
  });

  it("writes a hard break back as it reads it", () => {
    const md = "one  \ntwo";
    expect(marDocumentToMarkdown(marDocumentFromMarkdown(md))).toBe(md);
  });

  it("reads setext headings and a closed atx heading", () => {
    const doc = marDocumentFromMarkdown("Title\n=====\n\nSub\n---\n\n## Closed ##");
    expect(shape(doc)).toMatchObject([
      { kind: "heading", options: { level: 1 }, content: [{ insert: "Title" }] },
      { kind: "heading", options: { level: 2 }, content: [{ insert: "Sub" }] },
      { kind: "heading", options: { level: 2 }, content: [{ insert: "Closed" }] },
    ]);
  });

  it("reads a rule after a blank line as a rule, spaced or not", () => {
    expect(kindsOf(marDocumentFromMarkdown("a\n\n---\n\n* * *\n\n___\n\nb"))).toEqual([
      "paragraph",
      "horizontalRule",
      "horizontalRule",
      "horizontalRule",
      "paragraph",
    ]);
  });

  it("reads plus bullets and parenthesis numbering", () => {
    expect(kindsOf(marDocumentFromMarkdown("+ a\n+ b\n\n1) one\n2) two"))).toEqual(["bulletList", "orderedList"]);
  });

  it("lets a list interrupt a paragraph, and an ordered list only from one", () => {
    expect(kindsOf(marDocumentFromMarkdown("text\n- item"))).toEqual(["paragraph", "bulletList"]);
    expect(kindsOf(marDocumentFromMarkdown("born in\n1985. A year"))).toEqual(["paragraph"]);
  });

  it("reads tilde fences and indented code as code blocks", () => {
    const doc = marDocumentFromMarkdown("~~~js\nlet a\n~~~\n\n    plain\n\n    more\n\nafter");
    expect(shape(doc)).toMatchObject([
      { kind: "codeBlock", options: { language: "js" }, content: [{ insert: "let a" }] },
      { kind: "codeBlock", options: { language: "plaintext" }, content: [{ insert: "plain\n\nmore" }] },
      { kind: "paragraph" },
    ]);
  });

  it("reads the blocks inside a blockquote and writes them back", () => {
    const md = "> first\n>\n> - a\n> - b\n>\n> > inner";
    const doc = marDocumentFromMarkdown(md);
    expect(shape(doc)).toMatchObject([
      {
        kind: "blockquote",
        content: [
          { kind: "paragraph", content: [{ insert: "first" }] },
          { kind: "bulletList" },
          { kind: "blockquote", content: [{ kind: "paragraph", content: [{ insert: "inner" }] }] },
        ],
      },
    ]);
    expect(marDocumentToMarkdown(doc)).toBe(md);
  });

  it("keeps a table, a task list and an html block", () => {
    expect(
      kindsOf(marDocumentFromMarkdown('| a | b |\n|---|:-:|\n| 1 | 2 |\n\n- [ ] open\n- [x] done\n\n<div class="x">raw</div>')),
    ).toEqual(["table", "taskList", "html"]);
  });

  it("leaves a reference definition inside a code fence alone", () => {
    const doc = marDocumentFromMarkdown("```\n[ref]: /x\n```");
    expect(firstBlock(doc).content).toEqual([{ insert: "[ref]: /x" }]);
  });
});

describe("markdown the writer escapes", () => {
  it("writes literal marks so they read back as text", () => {
    for (const text of ["2 * 3 * 4", "_private_ and snake_case", "a `tick`", "[x](y)", "a ~~ b ~~", "back\\*slash"]) {
      const doc = marDocumentFromMarkdown("x");
      const block = firstBlock(doc);
      const literal = { ...doc, blocks: { ...doc.blocks, [block.id]: { ...block, content: [{ insert: text }] } } };
      expect(inlineOf(marDocumentToMarkdown(literal))).toEqual([{ insert: text }]);
    }
  });
});

describe("marked emoji shortcodes", () => {
  it("reads a shortcode the host maps to a character or to an image", () => {
    const emojis = { rocket: "🚀", octocat: "https://github.githubassets.com/images/icons/emoji/octocat.png" };
    expect(inlineOf("go :rocket: :octocat: :unknown:", { emojis })).toEqual([
      { insert: "go 🚀 " },
      {
        insert: { ref: "image" },
        attrs: { src: "https://github.githubassets.com/images/icons/emoji/octocat.png", alt: "octocat", href: "" },
      },
      { insert: " :unknown:" },
    ]);
  });

  it("leaves shortcodes as text without a map", () => {
    expect(inlineOf("go :rocket:")).toEqual([{ insert: "go :rocket:" }]);
  });
});

describe("markdown the model now keeps", () => {
  it("keeps the alt and the title of a block image", () => {
    const md = '![A ship](ship.png "The Falcon")';
    const doc = marDocumentFromMarkdown(md);
    expect(firstBlock(doc).options).toMatchObject({ src: "ship.png", alt: "A ship", title: "The Falcon" });
    expect(marDocumentToMarkdown(doc)).toBe(md);
  });

  it("keeps the alignment of each table column", () => {
    const md = "| a | b | c | d |\n| :-- | :-: | --: | --- |\n| 1 | 2 | 3 | 4 |";
    const doc = marDocumentFromMarkdown(md);
    const table = firstBlock(doc);
    const aligns = childIds(table).map((rowId) =>
      childIds(doc.blocks[rowId] as MarBlock).map((cellId) => (doc.blocks[cellId] as MarBlock).options.align),
    );
    expect(aligns).toEqual([
      ["left", "center", "right", undefined],
      ["left", "center", "right", undefined],
    ]);
    expect(marDocumentToMarkdown(doc)).toBe(md);
  });

  it("keeps a heading anchor, on atx and on setext headings", () => {
    const doc = marDocumentFromMarkdown("## Install {#install}\n\nSetup {#setup}\n=====");
    expect(shape(doc)).toMatchObject([
      { kind: "heading", options: { level: 2, anchor: "install" }, content: [{ insert: "Install" }] },
      { kind: "heading", options: { level: 1, anchor: "setup" }, content: [{ insert: "Setup" }] },
    ]);
    expect(marDocumentToMarkdown(doc)).toBe("## Install {#install}\n\n# Setup {#setup}");
  });
});
