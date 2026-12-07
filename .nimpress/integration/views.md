---
title: Block views
description: The registry of components that draw a block kind, in Vue, Svelte and React.
tags: [views, registry, blocks]
order: 4
---

A block view is the component that draws one block kind. The tree looks the kind up in the view registry and mounts what it finds. A kind without a view draws as its plain element: a code block as `pre`, a title block as editable text.

## Usage

### Register a view in Vue

Register through `defineAsyncComponent` so the view loads when a document first uses it.

```ts
import { defineAsyncComponent } from "vue";
import { registerBlockView } from "@nimling/marblocks";

registerBlockView({
  type: "codeBlock",
  component: defineAsyncComponent(() => import("./MyCodeBlock.vue")),
});
```

### Register a view in Svelte

Pass `component` for a loaded component or `loader` for a lazy one. Register before `MarBlockReader` mounts.

```ts
import { registerBlockView } from "@nimling/marblocks/svelte";

registerBlockView({
  type: "codeBlock",
  loader: () => import("./MyCodeBlock.svelte"),
});
```

### Register an editing view in Svelte

The Svelte editor draws a kind through its own registry, so a view registered with `registerBlockView` is for reading only. Register an editing view with `registerBlockEditView` before `MarBlockEditor` mounts.

```ts
import { registerBlockEditView } from "@nimling/marblocks/svelte";
import MyCodeBlockEdit from "./MyCodeBlockEdit.svelte";

registerBlockEditView({ type: "codeBlock", component: MyCodeBlockEdit });
```

An editing view receives the [Vue view props](#vue-view-props) and a `children` snippet that draws the child blocks.

### Register a view in React

`registerBlockView` comes from the React entry and takes the `component` that draws the kind. The component receives the same props as the [Vue view](#vue-view-props). It reads its child blocks with `useBlockChildren()`.

```tsx
import { registerBlockView, useBlockChildren } from "@nimling/marblocks/react";

function MyCallout({ node, editable }) {
  const children = useBlockChildren();
  return <aside data-editable={editable}>{children}</aside>;
}

registerBlockView({ type: "callout", component: MyCallout });
```

### Align the block handle

The block handle sits beside the hovered block. It lines up with the first line of the block's text, or with the middle of the block when it has no text near its top. A view that knows better marks one of its elements with `data-handle-align`, and the handle lines up with that element in every entry: with its first line when it holds several lines, otherwise with its middle.

```vue
<template>
  <figure>
    <figcaption data-handle-align>{{ node.options.title }}</figcaption>
    <slot />
  </figure>
</template>
```

## Vue view props

| Prop | Type | Description |
|---|---|---|
| `node` | `{ id, type, options, edit, read, textContent }` | The block: its id, its kind as `type.name`, its options and its plain text |
| `selected` | `boolean` | Whether the block is selected |
| `editable` | `boolean` | Whether the document is being edited |
| `engine` | `BlockEngine` | The engine that owns the document |
| `editor` | `{ isEditable, authoring }` | The edit state and whether the document is a template |
| `extension` | `{ options }` | The host callbacks that belong to the kind, such as `requestMedia` for media |
| `getPos` | `() => string` | The block id |
| `setText` | `(text: string) => void` | Writes the text of the block |
| `updateAttributes` | `(patch) => void` | Merges a patch into the block options |
| `deleteNode` | `() => void` | Removes the block |

`NodeViewWrapper` and `NodeViewContent` wrap a view and place the child blocks inside it.

## Svelte view props

| Prop | Type | Description |
|---|---|---|
| `block` | `MarBlock` | The block |
| `children` | `Snippet` | The child blocks, set for a kind that holds content |

`readerContext()` gives a view the document, the host callbacks of the reader and `update` for the options of a block.

## Kinds

The Vue entry ships no view. A host registers one per kind it wants drawn richly: `video`, `audio`, `pdf`, `file`, `bookmark`, `linkPreview`, `embed`, `pageBlock`, `article`, `tableOfContents`, `meetingNotes`, `codeBlock`, `titleBlock`, `callout`, `toggle`, `section`, `map`, `weather`, `image`, `html`, `textInput`, `choiceInput`, `ratingInput`, `poll`, `countdown`, `imageGrid`, `template` and `break`.

The Svelte entry ships views for `callout`, `toggle`, `section`, `break`, `template`, `html`, `image`, `imageGrid`, `tableOfContents`, `ratingInput`, `poll`, `countdown` and `meetingNotes`. A host registers `codeBlock`, `map`, `weather`, `textInput` and `choiceInput`, and can register any shipped kind again to take it over.
