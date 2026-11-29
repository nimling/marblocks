---
title: marblocks
type: hero
description: A block document engine with a Vue editor core, a Svelte reader and a framework free model.
hide: [toc]
data:
  eyebrow: "@nimling/marblocks"
  tagline: The block document engine, without the design system.
  lead: The core edits, syncs and serializes a document of blocks. Icons, menus, cards, pickers and media come from the host through integration points.
---

:::actions
[Get started](/get-started){"variant":"primary"}
[GitHub](https://github.com/nimling/marblocks){"variant":"secondary"}
:::

![marblocks](./logo.svg)

## What it is

1. A document is a flat map of blocks with a root order. Paragraphs, headings, lists, tables, callouts, media and inputs are all blocks.

2. The engine edits the document, keeps a selection and a history, and syncs over Yjs.

3. The serializers read and write JSON, HTML, Markdown and email HTML.

4. The package ships no design system component. The host supplies every visual part through the integration points, starting with [Host callbacks](/integration/config).

## The three entries

| Entry | Import | Holds |
|---|---|---|
| Vue | `@nimling/marblocks` | [MarBlockEditor](/components/editor) and [MarBlockReader](/components/reader), the editor engine, the block tree renderer, the interaction composables and collaboration |
| Svelte | `@nimling/marblocks/svelte` | [MarBlockReader](/components/reader), the renderer for reading, with its view and part registry |
| Core | `@nimling/marblocks/core` | The framework free model, operations, selection helpers and serializers |

## Licence

MIT. Copyright 2026 Nimtech AS.
