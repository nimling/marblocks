---
title: MarBlockEditor
type: component
data:
  system: marblocks-svelte
  component: MarBlockEditor
  package: "@nimling/marblocks/svelte"
---

## Usage

```ts
import { MarBlockEditor } from "@nimling/marblocks/svelte";
```

The block editor for Svelte, on the same engine, block drawing and interaction code as the Vue editor. The value arrives through `value` and `contentType` and changes leave through `onchange`. The regions are snippets: `aside`, `before`, `properties`, `after`, `handle` and `steps`. In `read` mode it draws the Svelte `MarBlockReader`. A host registers its own editable block views with `registerBlockEditView`.
