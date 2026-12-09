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

Menus, cards and tooltips are drawn by the reader unless the host handles `onOpenOverlay` and `onCloseOverlay`, and `overlayTo` mounts the built in ones elsewhere. `readonlyDisplay` is `"link"` or `"block"`, and the host data comes through resolvers such as `resolveWeather`.
