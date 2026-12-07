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

The block editor for Vue. It creates the engine, or mounts one the host created through `engine`, and draws the document with its keyboard, clipboard, block handle and drag and drop. The value arrives through `v-model` and `contentType`. Switching `mode` to `read` draws the same engine through `MarBlockReader`. Menus, cards and notices are asked of the host through `open-overlay`, `close-overlay` and `notify`.
