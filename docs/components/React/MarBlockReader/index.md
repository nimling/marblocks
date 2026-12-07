---
title: MarBlockReader
type: component
data:
  system: marblocks-react
  component: MarBlockReader
  package: "@nimling/marblocks/react"
---

## Usage

```ts
import { MarBlockReader } from "@nimling/marblocks/react";
```

The read only surface for React. It runs on the engine, so it reads live over Yjs and shows mention cards through the host overlays. A stepped document is driven through the ref: `goToSection`, `nextSection`, `previousSection`, with `onSectionChange` firing on every move.
