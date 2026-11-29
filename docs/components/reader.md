---
title: MarBlockReader
description: The reader in Vue and in Svelte, which draws a document for reading and leaves everything around it to the host.
tags: [reader, vue, svelte, slots, component]
order: 2
---

`MarBlockReader` draws a document for reading. The Vue entry and the Svelte entry each have one under the same name, with the same regions. It draws the blocks and nothing around them. The Vue reader runs on the engine, so it reads live over Yjs and shows mention cards through the host overlays. The Svelte reader parses the value and renders it without an engine.

## Usage

### Read a document in Vue

```vue
<script setup lang="ts">
import { MarBlockReader } from "@nimling/marblocks";
import "@nimling/marblocks/dist/style.css";

const value = "# Hello\n\nA first paragraph.";
</script>

<template>
  <MarBlockReader :model-value="value" content-type="markdown" />
</template>
```

### Read a document in Svelte

```svelte
<script lang="ts">
  import { MarBlockReader } from "@nimling/marblocks/svelte";
  import "@nimling/marblocks/dist/svelte/style.css";

  const value = "# Hello\n\nA first paragraph.";
</script>

<MarBlockReader {value} contentType="markdown" />
```

### Compose the surroundings in Vue

```vue
<MarBlockReader :model-value="value">
  <template #before>
    <MyTitle />
  </template>
  <template #steps="{ index, count, previous, next }">
    <MyPager :index="index" :count="count" @previous="previous" @next="next" />
  </template>
</MarBlockReader>
```

### Compose the surroundings in Svelte

The same regions are snippets.

```svelte
<MarBlockReader {value}>
  {#snippet before()}
    <MyTitle />
  {/snippet}
  {#snippet steps({ index, count, previous, next })}
    <MyPager {index} {count} onprevious={previous} onnext={next} />
  {/snippet}
</MarBlockReader>
```

## Regions

| Region | Vue slot props | Svelte snippet argument | Without it |
|---|---|---|---|
| `aside` | `engine` | `{ doc }` | Nothing |
| `before` | `engine` | `{ doc }` | Nothing |
| `properties` | `entries`, `editable`, `change`, `engine` | `{ entries }` | The registered `propertyTable` part while the document has frontmatter, otherwise nothing |
| `after` | `engine` | `{ doc }` | Nothing |
| `steps` | `index`, `count`, `previous`, `next`, `goTo` | `{ index, count, previous, next, goTo }` | A plain previous and next control |

`aside` is a direct child of the reader frame. `before`, `properties` and `after` sit in the document column. `steps` is drawn only while the document reads in steps. A region the host passes empty is turned off, and the host can then draw the step control anywhere from the section controls below.

## Vue props

The reading subset of [Host callbacks](/integration/config) under the same names: `openAsset`, `mentionTypes`, `resolveLinkPreview`, `resolveArticle`, `resolvePoll`, `votePoll`, `countdownLabels`, `audioSocketUrl`, `createAudioSocket` and `resolveRecordingUrl`. These are its own.

| Prop | Type | Default | Description |
|---|---|---|---|
| `modelValue` | `MarDocument \| string` | `""` | The document, or a string read per `contentType` |
| `contentType` | `"json" \| "html" \| "markdown"` | `"json"` | How a string value is read |
| `type` | `"document" \| "template"` | | The document type |
| `engine` | `BlockEngine` | | An engine the host created. The reader then creates none |
| `ydoc`, `provider`, `collabField`, `user` | | | Yjs collaboration while reading |
| `headingNumbering` | `{ enabled, startLevel }` | | Automatic heading numbers |

## Vue events

`open-mention`, `open-article`, `open-page-block`, `open-recording` and `section-change`, and the overlay events `open-overlay`, `close-overlay` and `notify` of [MarBlockEditor](./editor).

## Svelte props

`value`, `contentType`, `type`, `headingNumbering`, the callbacks `openAsset`, `mentionTypes`, `resolveLinkPreview`, `resolvePoll`, `votePoll`, `countdownLabels`, `audioSocketUrl` and `createAudioSocket`, the events `onopenmention`, `onopenpageblock`, `onopenrecording` and `onsectionchange`, and the snippets of the regions above.

## Section controls

Both readers expose `goToSection(index)`, `nextSection()` and `previousSection()`. `sectionIndex` and `sectionCount` are refs in Vue and functions in Svelte.

## Layout

The reader takes the width of its container and the height of its content, with no padding and no minimum height of its own. The custom properties of [Styling](/integration/styling) set a frame where the host wants one.
