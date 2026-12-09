---
title: Get started
description: Install marblocks, pick an entry and mount a first document in Vue, Svelte, React or a plain page.
tags: [install, vue, svelte, react, element, core]
order: 1
---

marblocks is a block document engine published as `@nimling/marblocks`. It has six entries: Vue at the package root, Svelte at `/svelte`, React at `/react`, plain DOM at `/element`, the framework free core at `/core` and the Yjs binding at `/collab`. The editor and the reader exist in Vue, Svelte, React and plain DOM on one shared engine.

## Install

```bash
pnpm add @nimling/marblocks
```

`vue`, `svelte`, `react` and `react-dom` are optional peer dependencies. `yjs` and `y-protocols` are optional peers too, needed only with the collab entry. Install the ones the entry needs. The React entry needs `react` and `react-dom` 19.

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

The editor draws nothing around the document. [MarBlockEditor](/components/editor) lists the slots a host fills with its own toolbar, sidebar and handle.

A host that wants its own shell builds it from the same pieces, which are framework free: `createBlockEditor` returns the engine, `BlockTree` draws its blocks, and `useBlockHover`, `useBlockDrag`, `useBlockSelect`, `useSuggest` and `useMention` add the block handle, drag and drop, block selection, the slash menu and mention cards. Each takes the engine and an object with the surface element in `value`, and returns `destroy`, which the host calls on unmount. `createEditorSurface(engine, { shortcuts, clipboard })` bundles them with the keyboard, copy and paste handling, with `bind(surface, frame)` and `destroy()`.

### Edit a document in Svelte

```svelte
<script lang="ts">
  import { MarBlockEditor } from "@nimling/marblocks/svelte";
  import "@nimling/marblocks/dist/svelte/style.css";

  let value = $state("# Hello\n\nA first paragraph.");
</script>

<MarBlockEditor {value} contentType="markdown" onchange={(next) => (value = next)} />
```

### Edit a document in React

The React entry has its own stylesheet.

```tsx
import { useState } from "react";
import { MarBlockEditor } from "@nimling/marblocks/react";
import "@nimling/marblocks/dist/react/style.css";

export function Editor() {
  const [value, setValue] = useState("# Hello\n\nA first paragraph.");
  return <MarBlockEditor value={value} contentType="markdown" onChange={setValue} />;
}
```

### Edit a document in a plain page

The element entry needs no framework, no tokens and no overlay wiring. Its stylesheet carries light defaults for the `--mar-*` properties, and the slash menu, the block menu, mention cards and tooltips are drawn by the entry itself. A bare page works as it stands.

```html
<link rel="stylesheet" href="/node_modules/@nimling/marblocks/dist/element/style.css" />
<div id="editor"></div>
<script type="module">
  import { mountBlockEditor } from "@nimling/marblocks/element";

  mountBlockEditor(document.getElementById("editor"), {
    value: "# Hello\n\nA first paragraph.",
    contentType: "markdown",
  });
</script>
```

[Plain DOM](/components/element) lists the options and the handle.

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

### Read a document in React

```tsx
import { MarBlockReader } from "@nimling/marblocks/react";
import "@nimling/marblocks/dist/react/style.css";

export function Reader() {
  return <MarBlockReader value="# Hello" contentType="markdown" />;
}
```

### Convert a document without a framework

```ts
import { marDocumentFromMarkdown, marDocumentToHtml } from "@nimling/marblocks/core";

const html = marDocumentToHtml(marDocumentFromMarkdown("# Hello"));
```

### Collaborate over Yjs

The collab entry binds the engine to a Yjs document. `MarBlockEditor` calls the function with the engine it created.

```vue
<script setup lang="ts">
import * as Y from "yjs";
import { MarBlockEditor } from "@nimling/marblocks";
import { createYBinding } from "@nimling/marblocks/collab";
import "@nimling/marblocks/dist/style.css";

const ydoc = new Y.Doc();
</script>

<template>
  <MarBlockEditor :collab="(engine) => createYBinding(engine, { ydoc, provider, user })" />
</template>
```

Svelte and React pass the same function as `collab`.

## Customization

Every block kind draws by default and every overlay is built in until the host registers its own. The components are [MarBlockEditor](/components/editor) and [MarBlockReader](/components/reader). Continue with the integration points: [Host callbacks](/integration/config), [Events](/integration/events), [Overlays](/integration/overlays), [Block views](/integration/views), [Block parts](/integration/parts) and [Styling](/integration/styling).
