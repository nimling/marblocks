<p align="center">
  <img src="logo.svg" alt="marblocks" width="18%">
</p>

# marblocks

marblocks is a block document engine. A document is a flat map of blocks with a root order: paragraphs, headings, lists, tables, callouts, media, inputs and more. The engine edits that document, keeps a selection and a history, syncs it over Yjs, and reads and writes it as JSON, HTML, Markdown and email HTML.

The package holds the core only. It ships no design system component. Everything it needs from the application around it, icons, menus, cards, pickers, media, search and lookups, arrives through the integration points listed below. The engine produces events and listens to events, and the host answers them with its own components.

## Install

```bash
pnpm add @nimling/marblocks
```

`vue` and `svelte` are optional peer dependencies. Install the one your entry needs.

## The three entries

| Entry | Import | Holds |
|---|---|---|
| Vue | `@nimling/marblocks` | `MarBlockEditor` and `MarBlockReader`, the editor engine, the block tree renderer, the interaction composables, collaboration and everything the core entry holds |
| Svelte | `@nimling/marblocks/svelte` | `MarBlockReader`, the read only renderer, with its view and part registry |
| Core | `@nimling/marblocks/core` | The framework free model, operations, selection helpers and serializers |

Each framework entry has its stylesheet: `@nimling/marblocks/dist/style.css` for Vue and `@nimling/marblocks/dist/svelte/style.css` for Svelte. The styles read `--mar-*` custom properties, which the host defines.

## Vue

An editor:

```vue
<script setup lang="ts">
import { ref } from "vue";
import { MarBlockEditor } from "@nimling/marblocks";
import "@nimling/marblocks/dist/style.css";

const value = ref("# Hello\n\nA first paragraph.");
</script>

<template>
  <MarBlockEditor v-model="value" content-type="markdown" />
</template>
```

A reader:

```vue
<script setup lang="ts">
import { MarBlockReader } from "@nimling/marblocks";
import "@nimling/marblocks/dist/style.css";
</script>

<template>
  <MarBlockReader model-value="# Hello" content-type="markdown" />
</template>
```

Both draw the document and nothing around it. A toolbar, a sidebar, a property table and the block handle are slots the host fills, and the frame has no padding and no minimum height until the host sets one.

## Svelte

```svelte
<script lang="ts">
  import { MarBlockReader } from "@nimling/marblocks/svelte";
  import "@nimling/marblocks/dist/svelte/style.css";

  const value = "# Hello\n\nA first paragraph.";
</script>

<MarBlockReader {value} contentType="markdown" />
```

## Core

```ts
import { marDocumentFromMarkdown, marDocumentToHtml } from "@nimling/marblocks/core";

const html = marDocumentToHtml(marDocumentFromMarkdown("# Hello"));
```

## Integration points

Every point is optional. A point the host leaves out turns its feature off or draws a plain element in its place.

| Point | Kind | Entry | The host supplies |
|---|---|---|---|
| `registerBlockView` | registry | Vue, Svelte | The component that draws a block kind: code, media, map, poll and the rest |
| `registerBlockPart` `icon` | registry | Vue, Svelte | The glyph component, which receives `icon` as a name |
| `registerBlockPart` `checkbox` | registry | Vue, Svelte | The checkbox of a task item |
| `registerBlockPart` `propertyTable` | registry | Vue, Svelte | The table that shows the document frontmatter |
| `aside`, `before`, `properties`, `after`, `steps` | slot, snippet | Vue, Svelte | What is drawn around the document in `MarBlockEditor` and `MarBlockReader` |
| `handle` | slot | Vue | The button beside the hovered block in `MarBlockEditor` |
| `onOpenOverlay`, `open-overlay` | event | Vue | An overlay for `tooltip`, `mentionCard`, `blockMenu` and `slashMenu`, opened in the host modal system |
| `onCloseOverlay`, `close-overlay` | event | Vue | Closing the overlay with the given id |
| `onNotify`, `notify` | event | Vue | A notification, such as the copied link notice |
| `requestDate` | config | Vue | A date and time picker that resolves to the picked date |
| `requestMedia` | config | Vue | A media picker that resolves to an asset |
| `uploadFile` | config | Vue | Storage of a dropped file |
| `resolveCoordinates` | config | Vue | Geocoding of an address to latitude and longitude |
| `resolveRecordingUrl` | config | Vue | The audio url of a recording |
| `resolveLinkPreview` | config, prop | Vue, Svelte | Metadata of a link |
| `searchMentions`, `mentionTypes` | config, prop | Vue, Svelte | Mention suggestions and the mention types the host opens |
| `searchPages`, `createPageBlock` | config | Vue | Page suggestions and page creation |
| `searchArticles`, `resolveArticle` | config | Vue | Article suggestions and the current entry of an article |
| `createPoll`, `resolvePoll`, `votePoll`, `updatePoll` | config, prop | Vue, Svelte | The poll backend |
| `audioSocketUrl`, `createAudioSocket` | config, prop | Vue, Svelte | The socket of the recorder block |
| `countdownLabels` | config, prop | Vue, Svelte | Translated unit labels of the countdown block |
| `openAsset` | config, prop | Vue, Svelte | Opening an asset |
| `onUpdate`, `onCharDiff` | event | Vue | The document value after each change and the character difference |
| `onOpenMention`, `onOpenPageBlock`, `onOpenArticle`, `onOpenRecording` | event | Vue | Navigation when a reader opens a reference |
| `onRenamePageBlock`, `onCreatePageBlock` | event | Vue | Persistence of page block changes |
| `onopenmention`, `onopenpageblock`, `onopenrecording`, `onsectionchange` | event | Svelte | The same navigation events on `MarBlockReader`, and the section step state |
| `--mar-*` custom properties | css | Vue, Svelte | Colors, type sizes, radii and fonts |

The documentation in `docs/` has one page per group with every payload.

## Development

```bash
just install
just build
just test
just dev
```

## Licence

MIT. Copyright (c) 2026 Nimtech AS. See [LICENSE](LICENSE).
