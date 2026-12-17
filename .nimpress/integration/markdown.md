---
title: Markdown
description: What the Markdown reader and writer take, across regular Markdown, marked, the nimpress containers and the marblocks fences.
tags: [markdown, serialize, containers, fences, emoji]
order: 7
---

`marDocumentFromMarkdown(md, options)` reads a string into a document and `marDocumentToMarkdown(doc, { fence })` writes one back. Both are exported from every entry, `/core` included, so a host reads and writes Markdown without a framework.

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

The reader takes every container nimpress registers.

1. The callouts `tip`, `note`, `warning`, `info`, `check`, `abstract`, `success`, `question`, `failure`, `danger`, `bug`, `example` and `quote`. A callout takes a title and the `collapsible`, `open` and `inline` flags.

2. `details`.

3. `tabs`, with `::tab` markers between the tabs.

4. `code-group`.

5. `cards`.

6. `features`, with `feature` inside it.

7. `actions`.

8. `component`.

## marblocks fences

Any block kind writes as a fence named after the kind, with its options as JSON on the opening line. The writer uses colon fences by default and backtick fences with `{ fence: "backtick" }`. Both read back into the same blocks.

```ts
marDocumentToMarkdown(doc);
marDocumentToMarkdown(doc, { fence: "backtick" });
```

## Not read

Footnotes, definition lists, highlight with `==`, subscript and superscript, math, abbreviations and attribute lists other than a heading id stay as the text they were written as, because the model has no block or mark for them.

A colon block whose name is not a block kind keeps its body as ordinary blocks and drops the wrapper.

## Writing

The writer escapes a literal `*`, `_`, backtick, `~~` and a `[` that would open a link, so text reads back as text.
