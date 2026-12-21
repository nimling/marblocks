---
title: Markdown
description: What the Markdown reader and writer take, across regular Markdown, marked, the nimpress containers and the marblocks fences.
tags: [markdown, serialize, containers, fences, emoji]
order: 7
---

Markdown is a format a host registers. The package reads and writes JSON by itself, and every other format is a plugin. `@nimling/marblocks/formats/markdown` reads a string into a document and writes one back.

```ts
import { loadFormats } from "@nimling/marblocks";

await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);
```

Once registered, `contentType="markdown"` makes the editor and the reader read and emit Markdown, `engine.getContent("markdown", options)` writes it, and copy and paste go through it. A `contentType` other than `json` that no format is registered under throws `No "markdown" format is registered ...` with the import to add.

`marDocumentFromMarkdown(md, options)` and `marDocumentToMarkdown(doc, options)` are exported from the format module, so a host reads and writes Markdown without a framework.

```ts
import { marDocumentFromMarkdown, marDocumentToMarkdown } from "@nimling/marblocks/formats/markdown";
```

The block kinds other than the standard Markdown blocks are read and written when their [block plugin](/integration/plugins) is registered. A kind the model does not know is dropped on read, so register the plugins of the kinds a document holds before it is read. The format learns the fenced kinds of every plugin registered before or after it.

## The clipboard

Copy writes Markdown and paste reads it, through the format named by `EditorConfig.clipboardFormat`, which is `markdown` by default. With no such format registered, the browser handles copy and paste. A partial copy of a text run uses the `writeRange` of the format.

## Regular Markdown

The reader takes the following.

1. ATX headings with an optional closing run of hashes, and setext headings.

2. Paragraphs, whose consecutive lines join. Two trailing spaces or a trailing backslash make a hard break.

3. Bold and italic with `*` or `_`, nested marks, and three marks for both. Strikethrough with `~~`. Code spans.

4. Links with an optional title, reference links with their definitions, angle autolinks, bare `http`, `https` and `www.` urls, and mail autolinks.

5. Images and backslash escapes.

6. The inline html tags `strong`, `b`, `em`, `i`, `s`, `del`, `strike`, `code`, `a` and `br`.

7. Bullet lists with `-`, `*` or `+`, ordered lists with `1.` or `1)`, task lists and nested lists.

8. Blockquotes holding any block.

9. Tables with column alignment.

10. Fenced code with backticks or tildes, and indented code.

11. Rules and html blocks.

## What the model keeps

Three pieces of syntax carry data the document model stores.

| Syntax | Model | Description |
|---|---|---|
| `![alt](src "title")` on its own line | `alt` and `title` on the image block | A block image keeps both |
| `:---`, `:---:` and `---:` in the delimiter row | `align` on the table cell | Each cell keeps the alignment of its column |
| `## Heading {#id}` | `anchor` on the heading | The anchor is drawn as the element id |

A guarded block writes as an empty `guarded` fence. Its content and its guard live with the host, so neither is written. Inside a list it writes as its own fence between the items, and reads back as a list, the guarded block and a list.

## marked

marked reads GitHub flavoured Markdown, which the sections above cover. Emoji shortcodes are read when the host passes a map.

```ts
marDocumentFromMarkdown(md, { emojis: { rocket: "🚀" } });
```

A value that is a url becomes an inline image. Without a map a shortcode stays text.

## nimpress containers

The reader takes every container nimpress registers. The containers, tabs, cards, features, actions and code group are kinds of the `containers` plugin, so register it first.

1. The callouts `tip`, `note`, `warning`, `info`, `check`, `abstract`, `success`, `question`, `failure`, `danger`, `bug`, `example` and `quote`. A callout takes a title and the `collapsible`, `open` and `inline` flags.

2. `details`.

3. `tabs`, with `::tab` markers between the tabs.

4. `code-group`.

5. `cards`.

6. `features`, with `feature` inside it.

7. `actions`.

8. `component`.

## marblocks fences

A kind its plugin lists in `fenced` writes as a fence named after the kind, with its options as JSON on the opening line. The writer uses colon fences by default and backtick fences with `{ fence: "backtick" }`. Both read back into the same blocks. An image is written as `![alt](src)`, and as an `image` fence with its options as JSON when its size, aspect, frame or a fit other than cover is set, so those settings read back too.

```ts
marDocumentToMarkdown(doc);
marDocumentToMarkdown(doc, { fence: "backtick" });
```

## Not read

Footnotes, definition lists, highlight with `==`, subscript and superscript, math, abbreviations and attribute lists other than a heading id stay as the text they were written as, because the model has no block or mark for them.

A colon block whose name is not a block kind keeps its body as ordinary blocks and drops the wrapper.

## Writing

The writer escapes a literal `*`, `_`, backtick, `~~` and a `[` that would open a link, so text reads back as text.

## Export options

`marDocumentToMarkdown(doc, options)` and `marBlockToMarkdown(block, doc, options)` take these options. The same choices are read from `doc.options.export` when the call leaves them out, and the call wins over the document.

| Option | Description |
|---|---|
| `fence` | `"colon"` or `"backtick"`, the fence of the marblocks blocks |
| `frontmatter` | `false` leaves the front matter out. Written by default |
| `blocks` | A form per block kind: `"standard"`, `"custom"` or `"code"` |
| `blockIds` | The same, for single blocks by id, ahead of the form of their kind |

The three forms:

1. `standard` writes GFM and the nimpress callout alert: a callout as `> [!TIP]`, a toggle as `<details>`, a media or link block as a link. A kind with no standard form writes its content as ordinary blocks.
2. `custom` writes the fenced form of the block, a callout included.
3. `code` writes the custom form inside a plain code block, so a reader that knows no fences shows it as source.

```ts
marDocumentToMarkdown(doc, {
  frontmatter: false,
  blocks: { callout: "standard", poll: "code" },
});
```

## JSON and YAML

JSON is native. `marDocumentToJson` and `marDocumentFromJson` are in every entry and in `core`, and a document in JSON needs no registration. YAML is the `@nimling/marblocks/formats/yaml` format.

```ts
import { loadFormats } from "@nimling/marblocks";
import { marDocumentFromYaml, marDocumentToYaml } from "@nimling/marblocks/formats/yaml";

await loadFormats([() => import("@nimling/marblocks/formats/yaml")]);
```

`marDocumentToYaml` writes the whole document and `marDocumentFromYaml` reads it back to the same document. With the format registered, `contentType="yaml"` reads and emits a document as YAML in the editor, the reader and the element entry, and `engine.getContent("yaml")` gives it.

## HTML and email

`@nimling/marblocks/formats/html` reads and writes the HTML form of a document, `marDocumentFromHtml`, `marBlocksFromHtml` and `marDocumentToHtml`. `@nimling/marblocks/formats/email` writes it as email html, `marDocumentToEmailHtml`. Both draw a kind through the `html` form its plugin carries. They register as `html` and `email`, and email is written only.

## Document options

`doc.options` holds what a host would otherwise carry on the side, and travels in the JSON and the YAML:

1. `render.frontmatter`: shows the front matter when the `showFrontmatter` prop is not set.
2. `properties`: extra properties of the document, kept as they are.
3. `css.class` and `css.variables`: a class and custom properties, whose names start with `--`, set on the document column `.mar-block-editor-content`.
4. `export.frontmatter` and `export.blocks`: the defaults of the Markdown writer.
