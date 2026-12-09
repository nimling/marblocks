---
title: MarBlockEditor
type: component
data:
  system: marblocks-react
  component: MarBlockEditor
  package: "@nimling/marblocks/react"
---

## Usage

```ts
import { MarBlockEditor } from "@nimling/marblocks/react";
import "@nimling/marblocks/dist/react/style.css";
```

The block editor for React, on the same engine, block drawing and interaction code as the Vue editor. The value arrives through `value` and `contentType` and changes leave through `onChange`. The regions are render props: `aside`, `before`, `after`, `handle` and `steps`. The ref exposes `engine`, `getMarkdown`, `getHTML` and the section controls. A host registers its block views and parts with `registerBlockView` and `registerBlockPart` from the same entry.

Menus, cards and tooltips are drawn by the editor unless the host handles `onOpenOverlay` and `onCloseOverlay`, and `overlayTo` mounts the built in ones elsewhere. `slashCommands` takes the slash menu as json, `blockOptions` shapes the block menu, `readonlyDisplay` is `"link"` or `"block"` in read mode, and the host data comes through resolvers such as `resolveWeather`.
