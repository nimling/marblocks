---
title: MarBlockEditor
type: component
data:
  system: marblocks
  component: MarBlockEditor
  package: "@nimling/marblocks"
---

## Usage

```ts
import { MarBlockEditor } from "@nimling/marblocks";
```

The block editor for Vue. It creates the engine, or mounts one the host created through `engine`, and draws the document with its keyboard, clipboard, block handle and drag and drop. The value arrives through `v-model` and `contentType`. Switching `mode` to `read` draws the same engine through `MarBlockReader`. Menus, cards and tooltips are drawn by the editor unless the host handles `open-overlay` and `close-overlay`, and `overlayTo` mounts the built in ones elsewhere. `slashCommands` and `blockOptions` shape the slash menu and the block menu, and notices go through `notify`.
