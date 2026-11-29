---
title: Get started
description: Install marblocks, pick an entry and mount a first document in Vue or Svelte.
tags: [install, vue, svelte, core]
order: 1
---

marblocks is a block document engine published as `@nimling/marblocks`. It has three entries: Vue at the package root, Svelte at `/svelte` and the framework free core at `/core`.

## Install

```bash
pnpm add @nimling/marblocks
```

`vue` and `svelte` are optional peer dependencies. Install the one the entry needs.

## Usage

### Edit a document in Vue

`MarBlockEditor` creates the engine and draws the document with its keyboard, clipboard, block handle and drag and drop.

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

The editor draws nothing around the document. [MarBlockEditor](/components/editor) lists the slots a host fills with its own toolbar, sidebar, property table and handle.

A host that wants its own shell builds it from the same pieces: `createBlockEditor` returns the engine, `BlockTree` draws its blocks, and the composables `useBlockHover`, `useBlockDrag`, `useBlockSelect`, `useSuggest` and `useMention` add the block handle, drag and drop, block selection, the slash menu and mention cards. Each takes the engine and the surface element.

### Read a document in Vue

```vue
<script setup lang="ts">
import { MarBlockReader } from "@nimling/marblocks";
import "@nimling/marblocks/dist/style.css";
</script>

<template>
  <MarBlockReader model-value="# Hello" content-type="markdown" />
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

### Convert a document without a framework

```ts
import { marDocumentFromMarkdown, marDocumentToHtml } from "@nimling/marblocks/core";

const html = marDocumentToHtml(marDocumentFromMarkdown("# Hello"));
```

## Customization

The core draws plain elements until the host registers its own. The components are [MarBlockEditor](/components/editor) and [MarBlockReader](/components/reader). Continue with the integration points: [Host callbacks](/integration/config), [Events](/integration/events), [Overlays](/integration/overlays), [Block views](/integration/views), [Block parts](/integration/parts) and [Styling](/integration/styling).
