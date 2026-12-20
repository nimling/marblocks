---
title: Plain DOM
description: The element entry mounts the editor and the reader in a plain DOM node with no framework.
tags: [editor, reader, element, dom, component]
order: 3
---

The element entry mounts the block editor into any DOM node, and the separate element reader entry mounts the block reader. Both run on the shared engine code of the Vue, Svelte and React entries and draw the same document. The reader entry reaches no editor module. It has no peer dependency and bundles with any bundler.

## Usage

### Mount an editor in a plain page

```html
<link rel="stylesheet" href="/node_modules/@nimling/marblocks/dist/element/style.css" />
<div id="editor"></div>
<script type="module">
  import { mountBlockEditor, loadFormats } from "@nimling/marblocks/element";

  await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);

  const editor = mountBlockEditor(document.getElementById("editor"), {
    value: "# Hello\n\nA first paragraph.",
    contentType: "markdown",
    onChange: (value) => console.log(value),
  });
</script>
```

The format is registered before the editor mounts, because `contentType` is `json` or the name of a registered format. Block kinds beyond the standard Markdown blocks are registered the same way with `loadBlockPlugins([() => import("@nimling/marblocks/plugins/containers")])`, and a kind no plugin registered is dropped when the document is read.

The stylesheet carries light defaults for every `--mar-*` property it reads, so the page needs no tokens. Without `onOpenOverlay`, the slash menu, the block menu, the mention card and the tooltips are drawn by the entry itself, as [Overlays](/integration/overlays) describes. The entry needs no overlay wiring.

### Read a document

`mountBlockReader` comes from `@nimling/marblocks/element/reader`, a separate entry with its own stylesheet and its own registries. It draws a document for reading and takes the reading options of the table below. A host that mounts an editor and a reader registers its formats and block plugins from each entry it mounts.

```ts
import { mountBlockReader, loadFormats, loadBlockPlugins } from "@nimling/marblocks/element/reader";
import "@nimling/marblocks/dist/reader/element/style.css";

await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);
await loadBlockPlugins([() => import("@nimling/marblocks/plugins/containers")]);

const reader = mountBlockReader(target, { value, contentType: "markdown" });
```

## Options

Both functions take a target element and one options object. The host callbacks of [Host callbacks](/integration/config) are options under the same names. These are the rest. The reader takes the reading options only: `value`, `contentType`, `type`, `engine` (a `ReaderEngine`), `readonlyDisplay`, `resolveWeather`, `resolveGuarded`, the other reading callbacks, `headingNumbering`, `showFrontmatter`, `onSectionChange` and the regions `aside`, `before`, `after` and `steps`.

| Option | Description |
|---|---|
| `value` | The document, or a string read per `contentType` |
| `contentType` | How a string value is read and emitted: `json`, or the name of a registered format such as `markdown`, `yaml` or `html` |
| `mode` | `edit` or `read` |
| `type` | `document` or `template`. A template sets the edit modes and a document enforces them |
| `engine` | An engine the host created. The entry then creates none |
| `collab` | Attaches a collaboration binding to the engine, such as `createYBinding` from the collab entry |
| `shortcuts` | Whether the surface handles block selection, undo, redo, move and mark shortcuts |
| `clipboard` | Whether the surface copies as Markdown and converts pasted Markdown into blocks |
| `dragGhostTo` | Where the drag ghost is mounted |
| `overlayTo` | A selector or an element where the built in overlays mount, fixed against the anchor. Unset, they mount on their anchor inside the editor. Without effect while `onOpenOverlay` is set |
| `slashCommands` | The slash menu as JSON: an array of default titles, block kinds and commands, or `{ include, exclude, add }`. [Host callbacks](/integration/config) shows each form. Omitted, the default set |
| `blockOptions` | `exclude` removes block menu options by title, and `extend(options, { engine, blockIds })` returns the list the menu shows |
| `readonlyDisplay` | `link` or `block`. How read mode draws audio, video, pdf, file, bookmark, linkPreview, embed and pageBlock. Omitted, `link`. `block` draws the full drawing or the registered view. A block whose own `readonlyDisplay` option is set wins, and a block with no source stays a link |
| `resolveWeather` | `(place: { lat, lng }) => Promise<{ temperature, unit?, summary?, icon? } or null>`, the reading the weather card shows when it resolves |
| `guards` | What blocks may be hidden behind, as `{ id, label, description? }`, offered by the block menu |
| `requestGuard` | `(current) => Promise<MarBlockGuard or null>`, asks the host for a guard, handed the current one |
| `createGuarded`, `resolveGuarded`, `updateGuarded`, `deleteGuarded` | Keep, read, move and let go of the content of a guarded block, as [Host callbacks](/integration/config) describes |
| `headingNumbering` | Automatic heading numbers, as `{ enabled, startLevel }` |
| `onChange` | Called with the document after each change |
| `onSectionChange` | Called with `{ index, count }` while reading in steps |

## The handle

Both functions return a handle. The reader handle has `engine`, `update`, the section calls and `destroy`. The editor handle adds `getContent` and `startExternalDrag`.

| Member | Description |
|---|---|
| `engine` | The engine the entry draws |
| `update(options)` | Applies new options without remounting |
| `getContent(contentType, options)` | The document in JSON or in a registered format, with the options of that format. Editor handle only |
| `sectionIndex()` | The current section while reading in steps |
| `sectionCount()` | The number of sections |
| `goToSection(index)` | Moves to a section |
| `nextSection()` | Moves to the next section |
| `previousSection()` | Moves to the previous section |
| `startExternalDrag` | Starts dragging a new block in from the host's own palette |
| `destroy()` | Unmounts the entry and releases the engine |

## Regions

The regions of the other entries are options here. Each is a function that returns DOM.

| Option | Signature | Description |
|---|---|---|
| `aside` | `({ engine }) => Node` | Drawn in the frame beside the document column. Called once at mount |
| `before` | `({ engine }) => Node` | Drawn above the surface. Called once at mount |
| `after` | `({ engine }) => Node` | Drawn below the surface. Called once at mount |
| `handle` | `({ blockId, locked, dragStart, openMenu }) => Node` | Draws in place of the plain block handle. Called again when the hovered block changes |
| `steps` | `({ index, count, previous, next, goTo }) => Node` | Draws in place of the plain step control of a stepped document in read mode. Called again on every move |

### Add a toolbar

```ts
import { mountBlockEditor } from "@nimling/marblocks/element";

mountBlockEditor(target, {
  value,
  before: () => {
    const toolbar = document.createElement("div");
    toolbar.className = "toolbar";
    return toolbar;
  },
});
```

## Register views and parts

Views and parts are DOM functions. Each `mount` returns the element and may return `update` and `destroy`.

### Register a block view

`children` is an element the renderer fills with the child blocks.

```ts
import { registerBlockView } from "@nimling/marblocks/element";

registerBlockView({
  type: "callout",
  mount: (props, children) => {
    const el = document.createElement("aside");
    el.append(children);
    return { el };
  },
});
```

### Register a part

The parts are `icon` with the prop `icon`, and `checkbox` with `checked`, `disabled` and `change(value)`.

```ts
import { registerBlockPart } from "@nimling/marblocks/element";

registerBlockPart({
  type: "checkbox",
  mount: (props) => {
    const el = document.createElement("input");
    el.type = "checkbox";
    el.checked = props.checked;
    el.disabled = props.disabled;
    el.addEventListener("change", () => props.change(el.checked));
    return { el, update: (next) => (el.checked = next.checked) };
  },
});
```
