---
title: Block plugins
description: A block plugin adds block kinds to the model, the HTML form, the custom Markdown form and the slash menu, and loads lazily. The layout plugin is the first.
tags: [plugins, blocks, layout, split]
order: 6
---

A block plugin is plain data: the block kinds it adds with their block specific defaults, the HTML form of each kind that every drawing entry draws, the kinds written as custom Markdown fences, and the slash menu entries. Vue, Svelte, React and the element entry all draw a plugin's blocks from that data, so a plugin has no code per entry.

## Registering

```ts
import { loadBlockPlugins } from "@nimling/marblocks/core";

await loadBlockPlugins([() => import("@nimling/marblocks/plugins/layout")]);
```

A source is a plugin object or a lazy import of one. Await the call before a document that holds the blocks is read, since a kind the model does not know is dropped. The Vue, React and element entries export `loadBlockPlugins` and `registerBlockPlugin` from their own bundle, and so does the Svelte entry, and each registers into the model of that bundle.

## The plugin

| Field | Description |
|---|---|
| `name` | Unique among the registered plugins |
| `blocks` | A block kind with its category, content shape, `defaults` (the block specific settings), `childKinds` and `scaffold` (the parts made when the block is inserted). `flow: true` allows it wherever the base flow blocks are |
| `html` | The HTML form of each kind |
| `fenced` | Kinds written as a custom Markdown fence named after the kind |
| `slash` | Slash menu entries |

## The layout plugin

`verticalSplit` draws its `splitPane` children side by side and `horizontalSplit` draws them above each other, both as a CSS grid. A pane holds any flow block, a split included, so splits nest. They read and write as the custom Markdown fences `verticalSplit`, `horizontalSplit` and `splitPane`, in the JSON and the YAML of the document, in the HTML form and in email.
