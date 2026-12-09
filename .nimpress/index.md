---
title: marblocks
type: hero
description: A block document engine with an editor and a reader in Vue, Svelte, React and plain DOM on one framework free model.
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

2. The engine edits the document and keeps a selection and a history. The collab entry syncs it over Yjs.

3. The serializers read and write JSON, HTML, Markdown and email HTML.

4. The package ships no design system component. The host supplies every visual part through the integration points, starting with [Host callbacks](/integration/config).

## The six entries

| Entry | Import | Holds |
|---|---|---|
| Vue | `@nimling/marblocks` | [MarBlockEditor](/components/editor) and [MarBlockReader](/components/reader), the editor engine, the block tree renderer and the interaction composables |
| Svelte | `@nimling/marblocks/svelte` | [MarBlockEditor](/components/editor) and [MarBlockReader](/components/reader), the renderers for editing and reading, with their view and part registry |
| React | `@nimling/marblocks/react` | [MarBlockEditor](/components/editor) and [MarBlockReader](/components/reader), the block tree renderer, the signal hooks and the view and part registry |
| Plain DOM | `@nimling/marblocks/element` | [Plain DOM](/components/element): `mountBlockEditor` and `mountBlockReader` for any DOM node, with no peer dependency |
| Core | `@nimling/marblocks/core` | The framework free model, operations, selection helpers and serializers |
| Collab | `@nimling/marblocks/collab` | The Yjs binding for the engine, with awareness and remote cursors data. The only entry that needs `yjs` |

## Licence

MIT. Copyright 2026 Nimtech AS.
