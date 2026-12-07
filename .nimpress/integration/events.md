---
title: Events
description: The config fields the engine calls to tell the host that the document changed or that a reader opened a reference.
tags: [events, config, navigation]
order: 2
---

An event is a field on the engine config whose name starts with `on`. The engine calls it to tell the host that something happened and expects no answer. [MarBlockEditor](/components/editor) and the Vue [MarBlockReader](/components/reader) forward each one as an emit: `onOpenOverlay` as `open-overlay`, `onCloseOverlay` as `close-overlay`, `onNotify` as `notify`, `onUpdate` as `update:modelValue` and `change`, and the rest under their name in kebab case without `on`.

## Usage

### Listen to the engine

```ts
import { createBlockEditor } from "@nimling/marblocks";

const engine = createBlockEditor({
  onUpdate: (value) => emit("update:modelValue", value),
  onOpenMention: (mention) => router.push(mention.href),
});
```

### Listen to the Svelte reader

```svelte
<MarBlockReader
  {value}
  onopenmention={(mention) => goto(mention.href)}
  onsectionchange={({ index, count }) => console.log(index, count)}
/>
```

## Engine events

| Field | Payload | Description |
|---|---|---|
| `onUpdate` | `value: string` | The document after each change, in the configured content type |
| `onCharDiff` | `delta: number` | The change in character count |
| `onOpenMention` | `{ id, type, href }` | A mention was opened |
| `onOpenPageBlock` | `assetId: string` | A page block was opened |
| `onRenamePageBlock` | `assetId: string, label: string` | A page block was renamed |
| `onCreatePageBlock` | `assetId: string` | A page block was created |
| `onOpenArticle` | `articleId: string` | An article block was opened |
| `onOpenRecording` | `recId: string` | A recorder block opened its recording |
| `onNotify` | `severity, summary, detail?, timeoutMs?` | The engine has a notice for the person, such as a copied link |
| `onOpenOverlay` | `overlay: EditorOverlay` | The engine wants an overlay opened. See [Overlays](./overlays) |
| `onCloseOverlay` | `id: string` | The engine wants an overlay closed |

## Reader events

| Prop | Payload | Description |
|---|---|---|
| `onopenmention` | `{ id, type, href }` | A mention of a declared type was opened |
| `onopenpageblock` | `assetId: string` | A page block was opened |
| `onopenrecording` | `recId: string` | A recorder block opened its recording |
| `onsectionchange` | `{ index, count }` | The current section while reading in steps |
