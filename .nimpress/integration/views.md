---
title: Block views
description: The registry of components that draw a block kind, in Vue, Svelte and React.
tags: [views, registry, blocks]
order: 4
---

A block view is the component that draws one block kind. The tree looks the kind up in the view registry and mounts what it finds. A kind without a registered view draws its [default drawing](#default-drawings) from the shared render tree, and a title block draws as editable text.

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

## Default drawings

Every block kind draws from the shared render tree with no view registered, in the Vue, Svelte, React and element entries alike. A view a host registers with `registerBlockView` still wins over the default for its kind.

The kinds with a default drawing are `callout`, `toggle`, `section`, `template`, `break`, `image`, `imageGrid`, `countdown`, `poll`, `ratingInput`, `textInput`, `choiceInput`, `tableOfContents`, `meetingNotes`, `video`, `audio`, `pdf`, `embed`, `map`, `file`, `bookmark`, `linkPreview`, `pageBlock`, `article`, `weather`, `codeBlock` and `html`.

1. `codeBlock` is a `textarea` that commits as the person types and follows undo in edit mode, and `pre` with `code` in read mode.

2. `html` is a sandboxed `iframe` with `srcdoc`. In edit mode a source `textarea` shows while `source` is on or the block is empty, and it commits as the person types and follows undo.

The default drawings use the bindings the host configures in [Host callbacks](/integration/config). Without a binding the drawing shows the block's own options only and binds no click.

3. `poll` shows the results, the percentages and the vote of the person, from `resolvePoll` and `votePoll`.

4. `bookmark` and `linkPreview` show title, description and image from `resolveLinkPreview`.

5. `article` shows the entry from `resolveArticle`.

6. `weather` shows the reading from `resolveWeather`.

7. `countdown` ticks once a second while it has time left.

### Read mode

`readonlyDisplay` decides how `audio`, `video`, `pdf`, `file`, `bookmark`, `linkPreview`, `embed` and `pageBlock` draw in read mode. Unset, it is `"link"` and each stays a link. `"block"` draws the full drawing, or the view the host registered for the kind. A block whose own `readonlyDisplay` option is set wins over the document, and a block with no source stays a link. The prop exists on the editor and the reader of the Vue, Svelte, React and element entries.

```vue
<MarBlockReader :model-value="value" readonly-display="block" />
```

### Limits

The default drawing is plain. A host that needs more registers a view.

1. `tableOfContents` is always inline.

2. The input kinds, `textInput`, `choiceInput` and `ratingInput`, store no value.

### Views the Svelte reader ships

The Svelte reader also ships views for `callout`, `toggle`, `section`, `break`, `template`, `html`, `image`, `imageGrid`, `tableOfContents`, `ratingInput`, `poll`, `countdown` and `meetingNotes`. A host can register any of them again to take it over.
