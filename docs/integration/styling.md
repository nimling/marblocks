---
title: Styling
description: The stylesheets of the two framework entries and the css custom properties the host defines for them.
tags: [styling, css, tokens, theme]
order: 6
---

Each framework entry has one stylesheet. The rules carry structure and spacing, and read every color, type size and font from `--mar-*` custom properties. The host defines those properties, so the document follows the theme of the application.

## Usage

### Load the stylesheet

```ts
import "@nimling/marblocks/dist/style.css";
```

```ts
import "@nimling/marblocks/dist/svelte/style.css";
```

### Define the properties

```css
:root {
  --mar-text-color: #1f2430;
  --mar-text-muted-color: #6b7280;
  --mar-primary-color: #4f46e5;
  --mar-surface-0: #ffffff;
  --mar-surface-100: #f3f4f6;
  --mar-content-border-color: #e5e7eb;
}
```

## Properties the host defines

| Property | Description |
|---|---|
| `--mar-text-color`, `--mar-text-muted-color` | Body text and secondary text |
| `--mar-primary-color`, `--mar-primary-contrast-color` | The accent and the text on it |
| `--mar-primary-50` to `--mar-primary-700` | The accent scale |
| `--mar-surface-0` to `--mar-surface-950` | The neutral scale for grounds, borders and quiet text |
| `--mar-content-border-color`, `--mar-content-border-radius` | Borders and corners of framed blocks |
| `--mar-success-color`, `--mar-danger-color` | State colors |
| `--mar-red-500`, `--mar-red-600`, `--mar-green-500`, `--mar-green-600`, `--mar-yellow-500`, `--mar-yellow-600`, `--mar-amber-500` | Callout and status colors |
| `--mar-highlight-background` | The ground of highlighted text |
| `--mar-overlay-color`, `--mar-overlay-muted-color`, `--mar-overlay-backdrop`, `--mar-overlay-text-shadow`, `--mar-image-backdrop` | Text and scrims over images |
| `--mar-text-2xs`, `--mar-text-xs`, `--mar-text-sm`, `--mar-text-base` | Type sizes |
| `--mar-font-sans`, `--mar-font-serif`, `--mar-font-mono`, `--mar-font-rounded`, `--mar-font-inter`, `--mar-font-source-serif`, `--mar-font-jetbrains-mono`, `--mar-font-nunito` | The font stacks a document can choose |
| `--mar-field-min-height`, `--mar-field-label-width`, `--mar-field-label-gap` | Sizes of input blocks |

## Properties the core sets

The core sets these on its own elements. A host can override them on `.mar-block-editor`.

| Property | Description |
|---|---|
| `--mar-block-width`, `--mar-block-inset` | The page width and padding of the document, set from the document's own `width` and `page.padding` |
| `--mar-block-frame-padding` | Padding of the editor and reader frame. Unset, the frame has none and fills the width and height of what it is placed in |
| `--mar-block-min-height` | Minimum height of the document column. Unset, the column fills the frame, so the whole space takes a click; in a container with no height of its own it is as tall as its content |
| `--mar-block-pad-x`, `--mar-block-pad-y`, `--mar-block-radius` | Padding and corners of a block |
| `--mar-block-hover-bg`, `--mar-block-selected-bg`, `--mar-block-drop-line` | Hover, selection and drop feedback |
| `--mar-toc-side-width`, `--mar-toc-side-gutter`, `--mar-toc-side-reserve`, `--mar-toc-scale`, `--mar-toc-depth` | The table of contents |
| `--mar-page-from`, `--mar-page-count` | Page numbering |
