---
title: MarBlockEditor
description: The Vue editor shell, which draws the document with its keyboard, clipboard and block handle and leaves everything around it to the host.
tags: [editor, vue, slots, component]
order: 1
---

`MarBlockEditor` is the mounted editor of the Vue entry. It creates the engine, draws the block tree and handles typing, selection, shortcuts, copy, paste, the block handle and drag and drop. It draws nothing else. A toolbar, a title, a sidebar and a page frame are the host's own markup, placed around the component or inside it through slots.

## Usage

### Mount an editor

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

### Answer the overlays

The slash menu, the block menu, mention cards and tooltips are overlays the host opens. The editor emits them, as [Overlays](/integration/overlays) describes.

```vue
<MarBlockEditor
  v-model="value"
  @open-overlay="modals.open($event)"
  @close-overlay="modals.close($event)"
  @notify="(severity, summary) => toast(severity, summary)"
/>
```

### Compose the surroundings

Every slot is empty until the host fills it.

```vue
<MarBlockEditor v-model="value">
  <template #before="{ engine }">
    <MyToolbar :engine="engine" />
  </template>
  <template #aside>
    <MyOutline />
  </template>
  <template #properties="{ entries, editable, change }">
    <MyPropertyTable :entries="entries" :editable="editable" @change="change" />
  </template>
  <template #handle="{ dragStart, openMenu }">
    <MyIconButton icon="more-vert" @pointerdown="dragStart" @click="openMenu" />
  </template>
</MarBlockEditor>
```

### Mount an engine the host created

A host that needs the engine before the editor mounts creates it with `createBlockEditor` and passes it as `engine`. The content, collaboration and callback props are then left to that engine, and its own config carries the events.

```vue
<script setup lang="ts">
import { MarBlockEditor, createBlockEditor } from "@nimling/marblocks";

const engine = createBlockEditor({ content: "", onOpenOverlay: (overlay) => modals.open(overlay) });
</script>

<template>
  <MyToolbar :engine="engine" />
  <MarBlockEditor :engine="engine" />
</template>
```

## Slots

| Slot | Props | Where it is drawn | Without the slot |
|---|---|---|---|
| `aside` | `engine` | A direct child of the editor frame, beside the document column | Nothing |
| `before` | `engine` | Inside the document column, above the properties and the surface | Nothing |
| `properties` | `entries`, `editable`, `change`, `engine` | Above the surface, in place of the property table | The registered `propertyTable` part while the document has frontmatter, otherwise nothing |
| `after` | `engine` | Inside the document column, below the surface | Nothing |
| `handle` | `blockId`, `locked`, `dragStart`, `openMenu` | Beside the hovered block | A plain button that drags the block and opens its menu |
| `steps` | `index`, `count`, `previous`, `next`, `goTo` | Below the surface while reading a stepped document | A plain previous and next control |

A slot the host passes empty turns its region off: an empty `handle` slot removes the handle, and an empty `properties` slot lets the host draw the frontmatter elsewhere from `engine.doc.value.frontmatter`.

## Props

The editor takes every host callback of [Host callbacks](/integration/config) as a prop under the same name. These are its own.

| Prop | Type | Default | Description |
|---|---|---|---|
| `modelValue` | `MarDocument \| string` | `""` | The document, or a string read per `contentType` |
| `mode` | `"edit" \| "read"` | `"edit"` | Read mode draws the same engine through [MarBlockReader](./reader) |
| `contentType` | `"json" \| "html" \| "markdown"` | `"json"` | How a string value is read and emitted |
| `type` | `"document" \| "template"` | | A template sets the edit modes and a document enforces them |
| `engine` | `BlockEngine` | | An engine the host created. The editor then creates none |
| `ydoc`, `provider`, `collabField`, `user` | | | Yjs collaboration and the identity on remote cursors |
| `headingNumbering` | `{ enabled, startLevel }` | | Automatic heading numbers, bindable with `v-model:headingNumbering` |
| `shortcuts` | `boolean` | `true` | Whether the surface handles block selection, undo, redo, move and mark shortcuts |
| `clipboard` | `boolean` | `true` | Whether the surface copies as Markdown and converts pasted Markdown into blocks |
| `dragGhostTo` | `string \| HTMLElement` | `"body"` | Where the drag ghost is mounted |

## Events

| Event | Payload | Description |
|---|---|---|
| `update:modelValue`, `change` | `value: string` | The document after each change |
| `char-diff` | `diff: number` | The change in character count |
| `section-change` | `{ index, count }` | The current section while reading in steps |
| `update:headingNumbering` | `{ enabled, startLevel }` | The numbering after a change |
| `open-overlay` | `overlay: EditorOverlay` | The editor wants an overlay opened |
| `close-overlay` | `id: string` | The editor wants an overlay closed |
| `notify` | `severity, summary, detail?, timeoutMs?` | The editor has a notice for the person |
| `open-mention`, `open-article`, `open-page-block`, `open-recording` | the reference | A reference was opened |
| `create-page-block`, `rename-page-block` | the page | A page block changed |

## Exposed

`engine`, `getMarkdown()`, `getHTML()`, `startExternalDrag(event, { label, insert })` for dragging a new block in from the host's own palette, and the section controls `sectionIndex`, `sectionCount`, `goToSection(index)`, `nextSection()` and `previousSection()`.

## Layout

The editor takes the width of its container and the height of its content. It sets no padding and no minimum height of its own. The host sizes the container and sets the custom properties of [Styling](/integration/styling) on `.mar-block-editor` where it wants a frame.
