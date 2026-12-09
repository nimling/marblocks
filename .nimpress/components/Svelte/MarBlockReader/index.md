---
title: MarBlockReader
type: component
data:
  system: marblocks-svelte
  component: MarBlockReader
  package: "@nimling/marblocks/svelte"
---

## Usage

```ts
import { MarBlockReader } from "@nimling/marblocks/svelte";
```

The read only surface for Svelte. It parses the value and renders it without an engine, with its own block views for callouts, tabs, polls, countdowns and the table of contents. `nextSection`, `previousSection` and `goToSection` are exported on the instance and `onsectionchange` fires on every move.

`readonlyDisplay` is `"link"` or `"block"`, and the host data comes through resolvers such as `resolveWeather`, `resolveLinkPreview` and `resolvePoll`.
