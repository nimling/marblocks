---
title: Block parts
description: The registry of the small components the block tree uses, the icon, the checkbox and the property table.
tags: [parts, registry, icons, checkbox]
order: 5
---

A block part is a small component the tree uses inside its own markup. The core names icons and never draws them, so the glyph set stays with the host. The same holds for the checkbox of a task item and the table of document properties.

## Usage

### Register parts in Vue

```ts
import { registerBlockPart } from "@nimling/marblocks";
import MyIcon from "./MyIcon.vue";
import MyCheckbox from "./MyCheckbox.vue";
import MyPropertyTable from "./MyPropertyTable.vue";

registerBlockPart({ type: "icon", component: MyIcon });
registerBlockPart({ type: "checkbox", component: MyCheckbox });
registerBlockPart({ type: "propertyTable", component: MyPropertyTable });
```

### Register parts in Svelte

Register before `MarBlockReader` mounts.

```ts
import { registerBlockPart } from "@nimling/marblocks/svelte";
import MyIcon from "./MyIcon.svelte";
import MyPropertyTable from "./MyPropertyTable.svelte";

registerBlockPart({ type: "icon", component: MyIcon });
registerBlockPart({ type: "propertyTable", component: MyPropertyTable });
```

### Register parts in React

`registerBlockPart` comes from the React entry.

```ts
import { registerBlockPart } from "@nimling/marblocks/react";
import { MyIcon, MyCheckbox, MyPropertyTable } from "./parts";

registerBlockPart({ type: "icon", component: MyIcon });
registerBlockPart({ type: "checkbox", component: MyCheckbox });
registerBlockPart({ type: "propertyTable", component: MyPropertyTable });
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
| `propertyTable` | Vue | `entries` as the frontmatter list, `editable` in the editor, and the `change` listener that takes the new list | The properties are not shown |
| `propertyTable` | Svelte reader | `entries` as the frontmatter list | The properties are not shown |
| `propertyTable` | Svelte editor | `entries` as the frontmatter list, `editable` and `onchange(entries)` that takes the new list | The properties are not shown |
| `propertyTable` | React | `entries` as the frontmatter list, `editable` and `onChange(entries)` that takes the new list | The properties are not shown |

## Icon names

The core passes these names: `at` and the icon of each mention, `chevron-down`, `chevron-left`, `chevron-right`, the icon of a callout, the icons of read only link blocks, and the names in `PROPERTY_ICONS`. Slash commands and block options carry icon names for the host menus as well.

The names `more-vert`, `chevron-left` and `chevron-right` reach the icon part from the plain block handle and the plain step control. Without an icon part each draws a text glyph.

A property table part builds its rows from `entries` with the helpers `propertyKind`, `propertyText`, `propertyItems` and `propertyListFrom`. The `properties` slot of [MarBlockEditor](/components/editor) and [MarBlockReader](/components/reader) takes the place of the part for one mounted component.
