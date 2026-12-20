---
title: Block parts
description: The registry of the small components the block tree uses, the icon and the checkbox.
tags: [parts, registry, icons, checkbox]
order: 5
---

A block part is a small component the tree uses inside its own markup. The core names icons and never draws them, so the glyph set stays with the host. The same holds for the checkbox of a task item.

## Usage

### Register parts in Vue

```ts
import { registerBlockPart } from "@nimling/marblocks";
import MyIcon from "./MyIcon.vue";
import MyCheckbox from "./MyCheckbox.vue";

registerBlockPart({ type: "icon", component: MyIcon });
registerBlockPart({ type: "checkbox", component: MyCheckbox });
```

### Register parts in Svelte

Register before `MarBlockReader` mounts.

```ts
import { registerBlockPart } from "@nimling/marblocks/svelte";
import MyIcon from "./MyIcon.svelte";

registerBlockPart({ type: "icon", component: MyIcon });
```

### Register parts in React

`registerBlockPart` comes from the React entry.

```ts
import { registerBlockPart } from "@nimling/marblocks/react";
import { MyIcon, MyCheckbox } from "./parts";

registerBlockPart({ type: "icon", component: MyIcon });
registerBlockPart({ type: "checkbox", component: MyCheckbox });
```

## Parts

| Part | Entry | Props | Without the part |
|---|---|---|---|
| `icon` | Vue, Svelte | `icon` as the glyph name, with `class` and `style` passed through | An empty `span` with class `mar-be-icon` and the name in `data-icon` |
| `icon` | React | `icon` as the glyph name and `style` | An empty `span` with class `mar-be-icon` and the name in `data-icon` |
| `checkbox` | Vue | `modelValue`, `disabled` and the `update:modelValue` listener | A native checkbox |
| `checkbox` | Svelte reader | `value`, `disabled` and `class` | A disabled native checkbox |
| `checkbox` | Svelte editor | `value`, `disabled`, `class` and `onchange(value)` | A native checkbox |
| `checkbox` | React | `checked`, `disabled` and `onChange(value)` | A native checkbox |

## Icon names

The core passes these names: `at` and the icon of each mention, `chevron-down`, `chevron-left`, `chevron-right`, the icon of a callout, and the icons of read only link blocks. Slash commands and block options carry icon names for the host menus as well.

The names `more-vert`, `chevron-left` and `chevron-right` reach the icon part from the plain block handle and the plain step control. Without an icon part each draws a text glyph.

The document front matter is hidden by default. The `showFrontmatter` prop of the editor and the reader, in every entry, draws it as a `dl.mar-frontmatter` above the blocks. A host that draws its own reads `engine.doc.value.frontmatter` and builds its rows with the helpers `propertyKind`, `propertyText`, `propertyItems` and `propertyListFrom`.
