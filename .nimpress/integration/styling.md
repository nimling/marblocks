---
title: Styling
description: The stylesheets of the editor and the reader entries, the css custom properties the host defines for them, the classes of the overlays and tables, and how a document and a block carry their own classes and variables.
tags: [styling, css, tokens, theme]
order: 6
---

Each editor entry has one stylesheet, and each reader entry has a smaller one. The rules carry structure and spacing, and read every color, type size and font from `--mar-*` custom properties. The stylesheet opens with light defaults for those properties, and the host defines its own, so the document follows the theme of the application.

## Usage

### Load the stylesheet

```ts
import "@nimling/marblocks/dist/style.css";
```

```ts
import "@nimling/marblocks/dist/svelte/style.css";
```

```ts
import "@nimling/marblocks/dist/react/style.css";
```

```ts
import "@nimling/marblocks/dist/element/style.css";
```

An editor stylesheet holds the reader rules and the editor rules, so a page that mounts an editor loads one file.

### Load the reader stylesheet

A page that only reads mounts a reader entry and loads the reader stylesheet. It holds the rules of the blocks and the text, the tooltip and the mention card, and no editor rule: no handle, drag ghost, selection, remote cursor, slash menu, block menu, table edge buttons, source field or placeholder.

```ts
import "@nimling/marblocks/dist/reader/style.css";
```

```ts
import "@nimling/marblocks/dist/reader/svelte/style.css";
```

```ts
import "@nimling/marblocks/dist/reader/react/style.css";
```

```ts
import "@nimling/marblocks/dist/reader/element/style.css";
```

A host that mounts an editor and a reader of one framework loads the editor stylesheet, which carries the reader rules too.

### Set the width

The surface is `width: 100%` with `max-width: var(--mar-block-width, none)`. The surrounding container sets the width, and a document that carries its own `width` sets `--mar-block-width`.

### Define the properties

The defaults sit under `:where(:root)`, so any declaration of the host on `:root` overrides them and the plain DOM entry is usable on a bare page.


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
| `--mar-font-sans`, `--mar-font-serif`, `--mar-font-mono`, `--mar-font-rounded`, `--mar-font-inter`, `--mar-font-source-serif`, `--mar-font-jetbrains-mono`, `--mar-font-nunito` | The font stacks a document can choose |
| `--mar-field-min-height`, `--mar-field-label-width`, `--mar-field-label-gap` | Sizes of input blocks |
| `--mar-guard-color`, `--mar-guard-size`, `--mar-guard-offset` | The dot a guarded block draws past the end of its first block: its color, its size, and how far past the end it sits. Unset, a small red dot half an em past the end. A host leaves that much room on the right of the editor and the reader |
| `--mar-text-2xs`, `--mar-text-xs`, `--mar-text-sm` | Type sizes, `0.6875em`, `0.75em` and `0.8125em`: the slider value, the block handle and tooltips, and the menus and popovers. A menu, a popover or a tooltip mounted outside the editor, through `overlayTo`, takes its em from where it is mounted, so a host that portals them sets `--mar-text-sm` and `--mar-text-xs` there, in its own size |

## Text sizes

Every text size is in em of the host, so the editor and the reader scale with the font size of the container they are placed in. Each size is a custom property with its default, read on the class of its element; a host restyles a size by setting the property, or the class. The defaults are relative to the element's parent: the document body is `0.875em` of the editor, and the sizes inside it are relative to the body.

| Property | Class | Default |
|---|---|---|
| `--mar-text-body` | `.mar-block-surface` | `0.875em` |
| `--mar-text-h1`, `--mar-text-h2`, `--mar-text-h3`, `--mar-text-h4` | the headings in `.mar-block-surface` | `2.1429em`, `1.7143em`, `1.4286em`, `1.0714em` |
| `--mar-text-title` | `h1[data-type="title"]` | `2.8571em` |
| `--mar-text-fs-sm`, `--mar-text-fs-lg`, `--mar-text-fs-xl` | a block's `[data-fs]` | `0.857em`, `1.143em`, `1.286em` |
| `--mar-text-code`, `--mar-text-inline-code`, `--mar-text-code-language`, `--mar-text-code-tab` | `pre`, `code`, `.mar-be-code-language`, `.mar-be-tabs-code .mar-be-tabs-tab` | `0.8571em`, `1em`, `0.75em`, `0.75em` |
| `--mar-text-table`, `--mar-text-table-edge` | `table`, `.mar-table-edge-btn` | `0.8571em`, `1.0833em` |
| `--mar-text-quote-sm`, `--mar-text-quote-md`, `--mar-text-quote-lg` | `blockquote[data-size] .mar-be-text` | `0.8571em`, `1.0714em`, `1.3571em` |
| `--mar-text-callout-title`, `--mar-text-callout-icon` | `.mar-callout-title`, `.mar-callout-icon .mar-icon` | `0.6875em`, `1.1429em` |
| `--mar-text-details-marker`, `--mar-text-toggle-summary`, `--mar-text-section-heading` | the details marker, `.mar-be-toggle-summary-text`, `.mar-be-section-heading` | `0.6em`, `0.9375em`, `1.125em` |
| `--mar-text-tab`, `--mar-text-action` | `.mar-be-tabs-tab`, `.mar-be-action` | `0.8125em`, `0.9375em` |
| `--mar-text-feature-icon`, `--mar-text-feature-title`, `--mar-text-feature-body` | `.mar-be-feature-icon-text`, `.mar-be-feature-title`, `.mar-be-feature-body` | `2.2857em`, `1em`, `0.875em` |
| `--mar-text-component-label`, `--mar-text-component-kind` | `.mar-be-component-label`, `.mar-be-component-kind` | `0.85em`, `0.75em` |
| `--mar-text-template`, `--mar-text-template-ref`, `--mar-text-source` | `.mar-be-template`, `.mar-be-template-ref`, `.mar-be-source` | `1em`, `0.875em`, `0.875em` |
| `--mar-text-card-title`, `--mar-text-card-description`, `--mar-text-card-meta`, `--mar-text-card-thumb`, `--mar-text-card-thumb-inline`, `--mar-text-article-title` | the `.mar-be-card-*` parts and `.mar-be-article .mar-be-card-title` | `0.9375em`, `0.8125em`, `0.75em`, `1.125em`, `1em`, `1.125em` |
| `--mar-text-audio-title`, `--mar-text-audio-description`, `--mar-text-rec-title`, `--mar-text-rec-text` | `.mar-be-audio-title`, `.mar-be-audio-description`, `.mar-be-rec-readonly-title`, `.mar-be-rec-readonly-text` | `0.9375em`, `0.8125em`, `0.9375em`, `0.8125em` |
| `--mar-text-grid-title-sm`, `--mar-text-grid-title-md`, `--mar-text-grid-title-lg`, `--mar-text-grid-title-xl` | `.mar-be-image-grid-title-*` | `0.875em`, `1.125em`, `1.5em`, `2em` |
| `--mar-text-countdown-title`, `--mar-text-countdown-value`, `--mar-text-countdown-label` | `.mar-be-countdown-title`, `.mar-be-countdown-value`, `.mar-be-countdown-label` | `2em`, `2.25em`, `0.6875em` |
| `--mar-text-poll-question`, `--mar-text-poll-option`, `--mar-text-poll-pct`, `--mar-text-poll-total` | `.mar-be-poll-question`, `.mar-be-poll-option`, `.mar-be-poll-option-pct`, `.mar-be-poll-total` | `0.9375em`, `0.875em`, `0.8571em`, `0.75em` |
| `--mar-text-input-label`, `--mar-text-input-control`, `--mar-text-input-choice` | `.mar-be-input-label`, `.mar-be-input-control`, `.mar-be-input-choice` | `0.9375em`, `0.875em`, `0.875em` |
| `--mar-text-empty-title`, `--mar-text-empty-hint`, `--mar-text-empty-art`, `--mar-text-empty-viewport`, `--mar-text-empty-thumb` | the `.mar-be-empty-*` parts | `0.9375em`, `0.8125em`, `1.75em`, `1.75em`, `1.125em` |
| `--mar-text-toc`, `--mar-text-toc-title`, `--mar-text-toc-item`, `--mar-text-toc-empty` | `.mar-toc`, times `--mar-toc-scale`, `.mar-toc-title`, `.mar-toc-item`, `.mar-toc-empty` | `0.8125em`, `0.846em`, `1em`, `1em` |
| `--mar-text-readonly-link`, `--mar-text-link-icon`, `--mar-text-heading-icon` | `.mar-be-readonly-link`, its icon, the heading fold chevron | `1em`, `1.1429em`, `1.2em` |
| `--mar-text-page-number`, `--mar-text-cursor-label` | `.mar-block-page-number`, `.mar-remote-cursor-label` | `0.75em`, `0.7143em` |
| `--mar-text-drag-ghost`, `--mar-text-drag-chip`, `--mar-text-drag-chip-icon` | `.mar-block-drag-ghost` and its chip | `0.875em`, `0.8571em`, `0.9167em` |
| `--mar-text-overlay-note`, `--mar-text-overlay-icon` | `.mar-overlay-row-note` and `.mar-overlay-card-note`, `.mar-overlay-row-icon` | `0.85em`, `0.85em` |


The sizes of the code language label, the table edge buttons, the remote cursor label, the drag ghost and its chip, the overlay icon and the source field are read by editor rules only, so they are in the editor stylesheet and not in the reader stylesheet.

## Properties the core sets

The core sets these on its own elements. A host can override them on `.mar-block-editor`.

| Property | Description |
|---|---|
| `--mar-block-width` | The page width of the document, set from the document's own `width`. The editor and the reader bring no inset of their own; the container they are placed in brings it |
| `--mar-block-handle-size`, `--mar-block-handle-pad`, `--mar-block-gutter` | The width of the more button of the block handle, the padding after it, and the left gutter of the document, their sum and the width of the handle. The gutter is the same in the editor, in read mode and in the reader, so the text never moves when a page switches between them. A host sets `--mar-block-gutter` on its own container: `0px` where a page is only ever read, or the width of a handle it draws itself |
| `--mar-block-frame-padding` | Padding of the editor and reader frame. Unset, the frame has none and fills the width and height of what it is placed in |
| `--mar-block-min-height` | Minimum height of the document column. Unset, the column fills the frame, so the whole space takes a click; in a container with no height of its own it is as tall as its content |
| `--mar-block-pad-x`, `--mar-block-pad-y`, `--mar-block-radius` | Padding and corners of a block |
| `--mar-block-hover-bg`, `--mar-block-selected-bg`, `--mar-block-drop-line` | Hover, selection and drop feedback |
| `--mar-toc-side-width`, `--mar-toc-side-gutter`, `--mar-toc-side-reserve`, `--mar-toc-scale`, `--mar-toc-depth` | The table of contents |
| `--mar-page-from`, `--mar-page-count` | Page numbering |

## Media framing

A picture, a video and an image grid take the framing settings their plugin declares: `size`, `aspect`, `frame` and `objectFit`, and a video its `poster`. The shared drawing sets them as css, in the editor and in every reader entry, so Vue, Svelte, React and the element entry draw them alike. A class a block carries is set on the element of the picture too.

| Setting | Drawn as |
|---|---|
| `size` | `small` or `medium` sets `mar-be-media-small` or `mar-be-media-medium` on the block, which takes `--mar-media-width-small`, a third of the column by default, or `--mar-media-width-medium`, two thirds. `full`, or no value, takes all of it |
| `aspect` | A ratio such as `16:9`, or `16/9`, set as the `aspect-ratio` of the frame. The picture or the video fills the frame |
| `frame` | The region the frame shows, `{ "x", "y", "width", "height" }` as fractions of the picture, with width and height from 0.05 to 1: the shape `MarImage` takes as its `frame` in components-nimtech. It needs an `aspect` or a height. Its left and top edge is the focus, and one divided by its width is the zoom |
| `objectFit` | `cover` crops the picture to fill its frame, `contain` fits all of it inside |
| `poster` | The still a video shows before it plays |

The block menu sets the size, the aspect, the focus across and down, and the zoom, which is 1 to 4, of a picture, a video and an image grid. Those controls are in the editor only.

A callout with the `highlight` tone draws on `--mar-highlight-background`, with a bar in `--mar-primary-color`.

## Overlay classes

The built in overlays of [Overlays](/integration/overlays) carry these classes, so a host restyles them with its own rules. A reader draws two overlays, the tooltip and the mention card, and its stylesheet holds `mar-overlay`, `mar-overlay-tooltip`, `mar-overlay-mentionCard` and `mar-overlay-fixed`. The slash menu, the block menu and their rows are in the editor stylesheet.

| Class | Description |
|---|---|
| `mar-overlay` | Every built in overlay. `data-side` and `data-align` carry the placement, and `--mar-overlay-offset` the distance from the anchor |
| `mar-overlay-tooltip`, `mar-overlay-slashMenu`, `mar-overlay-blockMenu`, `mar-overlay-mentionCard` | One per overlay type |
| `mar-overlay-fixed` | An overlay mounted through `overlayTo`, positioned against the anchor |
| `mar-overlay-row` | A row of the slash menu or the block menu |
| `mar-overlay-row-icon` | The glyph before the title of a row of the slash menu or the block menu |
| `mar-overlay-row-active` | The row of the slash menu that Enter chooses, or the block menu row that is open |
| `mar-overlay-row-cursor` | The block menu row the arrow keys reached |
| `mar-overlay-sub` | The choices or the input under an open block menu row |
| `mar-overlay-input` | The input of a block menu option that takes a value |

## Table classes

A click on the padding of a cell puts the caret in the cell. The column add and remove pair sits on the top border of the row at the column boundary, and the row pair on the left border of the table. Table, row and cell take no block padding and no block radius. `mar-table-wrap` and `mar-table-cell` are in both stylesheets, and the edge classes are in the editor stylesheet only.

| Class | Description |
|---|---|
| `mar-table-wrap` | The frame around a table |
| `mar-table-cell` | A cell |
| `mar-table-col-edge`, `mar-table-row-edge` | The column and row boundaries that carry the add and remove pair |
| `mar-table-edge-ctl`, `mar-table-edge-btn` | The pair and its buttons |

## Styling a document and a block from its JSON

A host that renders a given document styles marblocks through the document and not through marblocks itself. In every editor and reader entry:

1. `doc.options.css.class` and `doc.options.css.variables` are set on the document column `.mar-block-editor-content`.
2. A block carries a class and custom properties of its own. Every block plugin declares them as shared settings through `stylingSettings`, the setting `class` with the role `class` and the setting `variables` with the role `variables`, both stored in `block.attr`. A drawing reads them by the role of the setting, wherever the plugin stores it. The class string is added to the element of the block, and the record of `--` custom properties is set as its inline style. Names that do not start with `--` are ignored.

```json
{ "kind": "callout", "attr": { "class": "host-notice", "variables": { "--host-tone": "teal" } } }
```

The block specific settings, such as the `variant` of a callout, are in `block.options` and are declared by the plugin of the kind. [Block plugins](/integration/plugins) lists them.
