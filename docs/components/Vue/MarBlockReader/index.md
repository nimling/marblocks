---
title: MarBlockReader
type: component
data:
  system: marblocks
  component: MarBlockReader
  package: "@nimling/marblocks"
---

## Usage

```ts
import { MarBlockReader } from "@nimling/marblocks";
```

The read only surface for Vue. It runs on the engine, so it reads live over Yjs and shows mention cards through the host overlays. A document whose sections read as steps exposes `goToSection`, `nextSection` and `previousSection` and emits `section-change`.
