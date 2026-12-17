---
title: MarBlockReader
description: The reader in Vue, Svelte and React, which draws a document for reading and leaves everything around it to the host.
tags: [reader, vue, svelte, react, slots, component]
order: 2
---

`MarBlockReader` draws a document for reading. The Vue, Svelte and React entries each have one under the same name, with the same regions. It draws the blocks and nothing around them. The Vue and React readers run on the engine, so they read live over Yjs through the `collab` prop and show mention cards through the host overlays. The Svelte reader parses the value and renders it without an engine.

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

### Read a document in React

```tsx
import { MarBlockReader } from "@nimling/marblocks/react";
import "@nimling/marblocks/dist/react/style.css";

export function Reader() {
  return <MarBlockReader value="# Hello\n\nA first paragraph." contentType="markdown" />;
}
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

### Compose the surroundings in React

The same regions are render props.

```tsx
<MarBlockReader
  value={value}
  before={() => <MyTitle />}
  steps={({ index, count, previous, next }) => (
    <MyPager index={index} count={count} onPrevious={previous} onNext={next} />
  )}
/>
```

## Regions

| Region | Vue slot props | Svelte snippet argument | React render prop argument | Without it |
|---|---|---|---|---|
| `aside` | `engine` | `{ doc }` | `{ engine }` | Nothing |
| `before` | `engine` | `{ doc }` | `{ engine }` | Nothing |
| `after` | `engine` | `{ doc }` | `{ engine }` | Nothing |
| `steps` | `index`, `count`, `previous`, `next`, `goTo` | `{ index, count, previous, next, goTo }` | `{ index, count, previous, next, goTo }` | A plain previous and next control |

`aside` is a direct child of the reader frame. `before` and `after` sit in the document column. `steps` is drawn only while the document reads in steps. A region the host passes empty is turned off, and the host can then draw the step control anywhere from the section controls below.

## Vue props

The reading subset of [Host callbacks](/integration/config) under the same names: `openAsset`, `mentionTypes`, `resolveLinkPreview`, `resolveArticle`, `resolvePoll`, `votePoll`, `resolveWeather`, `countdownLabels`, `audioSocketUrl`, `createAudioSocket` and `resolveRecordingUrl`. These are its own.

| Prop | Type | Default | Description |
|---|---|---|---|
| `modelValue` | `MarDocument \| string` | `""` | The document, or a string read per `contentType` |
| `contentType` | `"json" \| "html" \| "markdown"` | `"json"` | How a string value is read |
| `type` | `"document" \| "template"` | | The document type |
| `engine` | `BlockEngine` | | An engine the host created. The reader then creates none |
| `collab` | `(engine) => MountedCollab` | | Attaches a collaboration binding so the surface stays live while reading |
| `headingNumbering` | `{ enabled, startLevel }` | | Automatic heading numbers |
| `overlayTo` | `string \| HTMLElement` | | Where the built in mention card and tooltips mount, fixed against the anchor. Unset, they mount on their anchor inside the reader. Without effect while the host handles `open-overlay` |
| `readonlyDisplay` | `"link" \| "block"` | `"link"` | How audio, video, pdf, file, bookmark, linkPreview, embed and pageBlock draw. `"block"` draws the full drawing or the registered view. A block whose own `readonlyDisplay` option is set wins, and a block with no source stays a link |
| `resolveGuarded` | `(id) => Promise<{ guard, content } \| null>` | | The content and the guard of a guarded block, drawn read only in its place with a dot past the end of its first block, titled with the guard's label. `null` leaves it undrawn |

## Vue events

`open-mention`, `open-article`, `open-page-block`, `open-recording` and `section-change`, and the overlay events `open-overlay`, `close-overlay` and `notify` of [MarBlockEditor](./editor).

## Svelte props

`value`, `contentType`, `type`, `headingNumbering`, the callbacks `openAsset`, `mentionTypes`, `resolveLinkPreview`, `resolvePoll`, `votePoll`, `resolveWeather`, `countdownLabels`, `audioSocketUrl` and `createAudioSocket`, the props `readonlyDisplay` and `resolveGuarded`, the events `onopenmention`, `onopenpageblock`, `onopenrecording` and `onsectionchange`, and the snippets of the regions above.

## React props

`value`, `contentType`, `type`, `engine`, `headingNumbering`, `overlayTo`, `readonlyDisplay` and `resolveGuarded` as in Vue, the collaboration prop `collab`, the reading callbacks of [Host callbacks](/integration/config) under the same names, the events `onOpenMention`, `onOpenArticle`, `onOpenPageBlock`, `onOpenRecording`, `onSectionChange`, `onOpenOverlay`, `onCloseOverlay` and `onNotify`, and the render props of the regions above.

## Section controls

All three readers expose `goToSection(index)`, `nextSection()` and `previousSection()`. `sectionIndex` and `sectionCount` are refs in Vue, functions in Svelte and members of the ref in React, which also holds `engine`.

## Layout

The reader takes the width of its container and the height of its content, with no inset and no minimum height of its own. It keeps the editor's left gutter, `--mar-block-gutter`, so a page reads with its text where the editor has it; a host sets the gutter to `0px` on its own container where a page is only ever read. The custom properties of [Styling](/integration/styling) set a frame where the host wants one.
