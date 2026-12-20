---
title: MarBlockReader
description: The reader in Vue, Svelte, React and plain DOM, from its own entries, which draws a document for reading and leaves everything around it to the host.
tags: [reader, vue, svelte, react, element, formats, slots, component]
order: 2
---

`MarBlockReader` draws a document for reading. The Vue, Svelte and React entries each have one under the same name, with the same regions, and the element entry has `mountBlockReader`. It draws the blocks and nothing around them.

The reader is separate from the editor. Each framework has a reader entry that reaches no editor module and carries its own stylesheet, and the reader engine is a `ReaderEngine`, made by `createReaderEngine`. The reader follows a live document through `value`, or through `engine.applyRemoteDoc(doc)` on a `ReaderEngine` the host holds.

| Entry | Import | Stylesheet |
|---|---|---|
| Vue | `@nimling/marblocks/reader` | `@nimling/marblocks/dist/reader/style.css` |
| Svelte | `@nimling/marblocks/svelte/reader` | `@nimling/marblocks/dist/reader/svelte/style.css` |
| React | `@nimling/marblocks/react/reader` | `@nimling/marblocks/dist/reader/react/style.css` |
| Element | `@nimling/marblocks/element/reader` | `@nimling/marblocks/dist/reader/element/style.css` |

JSON is the one format the reader reads by itself. `contentType` is `json` or the name of a format the host registered with `loadFormats`, and a name nothing registered throws `No "markdown" format is registered ...` with the import to add. A block kind beyond the standard Markdown blocks is drawn when its plugin is registered with `loadBlockPlugins`, and a kind the model does not know is dropped on read, so both are registered before the document is read. Each entry keeps its own registries, so a host that mounts an editor and a reader registers from each entry it mounts, as [Markdown](/integration/markdown) and [Block plugins](/integration/plugins) describe.

## Usage

### Read a document in Vue

```vue
<script setup lang="ts">
import { MarBlockReader, loadFormats, loadBlockPlugins } from "@nimling/marblocks/reader";
import "@nimling/marblocks/dist/reader/style.css";

await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);
await loadBlockPlugins([() => import("@nimling/marblocks/plugins/containers")]);

const value = "# Hello\n\nA first paragraph.";
</script>

<template>
  <MarBlockReader :model-value="value" content-type="markdown" />
</template>
```

### Read a document in Svelte

```svelte
<script lang="ts">
  import { MarBlockReader, loadFormats, loadBlockPlugins, loadBlockViews } from "@nimling/marblocks/svelte/reader";
  import "@nimling/marblocks/dist/reader/svelte/style.css";

  await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);
  await loadBlockPlugins([() => import("@nimling/marblocks/plugins/containers")]);
  await loadBlockViews([() => import("@nimling/marblocks/plugins/containers/svelte")]);

  const value = "# Hello\n\nA first paragraph.";
</script>

<MarBlockReader {value} contentType="markdown" />
```

### Read a document in React

```tsx
import { MarBlockReader, loadFormats, loadBlockPlugins } from "@nimling/marblocks/react/reader";
import "@nimling/marblocks/dist/reader/react/style.css";

await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);
await loadBlockPlugins([() => import("@nimling/marblocks/plugins/containers")]);

export function Reader() {
  return <MarBlockReader value="# Hello\n\nA first paragraph." contentType="markdown" />;
}
```

The Svelte views of a plugin are their own modules, since a view cannot be framework free. A Svelte host calls `loadBlockViews` as well as `loadBlockPlugins`, with the `/svelte` module of each plugin that has one: `containers`, `media`, `data`, `inputs` and `document`. A kind with no view is drawn by the shared drawing.

### Read a document in plain DOM

```ts
import { mountBlockReader, loadFormats } from "@nimling/marblocks/element/reader";
import "@nimling/marblocks/dist/reader/element/style.css";

await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);

const reader = mountBlockReader(target, { value, contentType: "markdown" });
```

The handle has `engine`, `update`, the section calls and `destroy`. [Plain DOM](./element) lists the options.

### Draw a block with a Vue view

The Vue reader entry exports `registerBlockView`, `NodeViewWrapper` and `NodeViewContent`, so a view draws in a host that loads only the reader. `NodeViewContent` places the child blocks of the block the view draws. The reader entry also exports `useMarInputAnswers`, `marInputKey` and `MAR_INPUT_ANSWERS`, and a view reads the same answers and children under the editor entry and under the reader entry.

```ts
import { defineComponent, h } from "vue";
import { NodeViewContent, NodeViewWrapper, registerBlockView } from "@nimling/marblocks/reader";

registerBlockView({
  type: "callout",
  component: defineComponent({
    setup: () => () => h(NodeViewWrapper, null, () => h(NodeViewContent)),
  }),
});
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
| `contentType` | `"json"` or the name of a registered format | `"json"` | How a string value is read |
| `type` | `"document" \| "template"` | | The document type |
| `engine` | `ReaderEngine` | | An engine the host created with `createReaderEngine`, or an editor engine. The reader then creates none |
| `headingNumbering` | `{ enabled, startLevel }` | | Automatic heading numbers |
| `overlayTo` | `string \| HTMLElement` | | Where the built in mention card and tooltips mount, fixed against the anchor. Unset, they mount on their anchor inside the reader. Without effect while the host handles `open-overlay` |
| `readonlyDisplay` | `"link" \| "block"` | `"link"` | How audio, video, pdf, file, bookmark, linkPreview, embed and pageBlock draw. `"block"` draws the full drawing or the registered view. A block whose own `readonlyDisplay` option is set wins, and a block with no source stays a link |
| `resolveGuarded` | `(id) => Promise<{ guard, content } \| null>` | | The content and the guard of a guarded block, drawn read only in its place with a dot past the end of its first block, titled with the guard's label. `null` leaves it undrawn |

## Vue events

`open-mention`, `open-article`, `open-page-block`, `open-recording` and `section-change`, and the overlay events `open-overlay` and `close-overlay`. The overlay of a reader is a `ReaderOverlay`, a `tooltip` or a `mentionCard`.

## Svelte props

`value`, `contentType`, `type`, `headingNumbering`, the callbacks `openAsset`, `mentionTypes`, `resolveLinkPreview`, `resolvePoll`, `votePoll`, `resolveWeather`, `countdownLabels`, `audioSocketUrl` and `createAudioSocket`, the props `readonlyDisplay` and `resolveGuarded`, the events `onopenmention`, `onopenpageblock`, `onopenrecording` and `onsectionchange`, the prop `showFrontmatter`, and the snippets of the regions above.

## React props

`value`, `contentType`, `type`, `engine`, `headingNumbering`, `overlayTo`, `readonlyDisplay` and `resolveGuarded` as in Vue, the prop `showFrontmatter`, the reading callbacks of [Host callbacks](/integration/config) under the same names, the events `onOpenMention`, `onOpenArticle`, `onOpenPageBlock`, `onOpenRecording`, `onSectionChange`, `onOpenOverlay` and `onCloseOverlay`, and the render props of the regions above.

## Section controls

The Vue, Svelte and React readers expose `goToSection(index)`, `nextSection()` and `previousSection()`. `sectionIndex` and `sectionCount` are refs in Vue, functions in Svelte and members of the ref in React, which also holds `engine`. The element handle has the same calls as functions.

## Layout

The reader takes the width of its container and the height of its content, with no inset and no minimum height of its own. It keeps the editor's left gutter, `--mar-block-gutter`, so a page reads with its text where the editor has it; a host sets the gutter to `0px` on its own container where a page is only ever read. The custom properties of [Styling](/integration/styling) set a frame where the host wants one.
