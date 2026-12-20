---
title: MarBlockEditor
description: The editor shell in Vue, Svelte and React, which draws the document with its keyboard, clipboard and block handle and leaves everything around it to the host.
tags: [editor, vue, svelte, react, slots, component]
order: 1
---

`MarBlockEditor` is the mounted editor. It exists in Vue, Svelte and React under the same name, on one shared engine. It creates the engine, draws the block tree and handles typing, selection, shortcuts, copy, paste, the block handle and drag and drop. It draws nothing else. A toolbar, a title, a sidebar and a page frame are the host's own markup, placed around the component or inside it through slots in Vue, snippets in Svelte and render props in React. JSON is the one format it reads and writes by itself. Markdown, YAML and HTML are formats the host registers with `loadFormats`, and every block kind beyond the standard Markdown blocks comes from a block plugin the host registers with `loadBlockPlugins`.

## Usage

### Mount an editor in Vue

```vue
<script setup lang="ts">
import { ref } from "vue";
import { MarBlockEditor, loadFormats, loadBlockPlugins } from "@nimling/marblocks";
import "@nimling/marblocks/dist/style.css";

await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);
await loadBlockPlugins([() => import("@nimling/marblocks/plugins/containers")]);

const value = ref("# Hello\n\nA first paragraph.");
</script>

<template>
  <MarBlockEditor v-model="value" content-type="markdown" />
</template>
```

### Mount an editor in Svelte

```svelte
<script lang="ts">
  import { MarBlockEditor, loadFormats, loadBlockPlugins } from "@nimling/marblocks/svelte";
  import "@nimling/marblocks/dist/svelte/style.css";

  await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);
  await loadBlockPlugins([() => import("@nimling/marblocks/plugins/containers")]);

  let value = $state("# Hello\n\nA first paragraph.");
</script>

<MarBlockEditor {value} contentType="markdown" onchange={(next) => (value = next)} />
```

### Mount an editor in React

```tsx
import { useState } from "react";
import { MarBlockEditor, loadFormats, loadBlockPlugins } from "@nimling/marblocks/react";
import "@nimling/marblocks/dist/react/style.css";

await loadFormats([() => import("@nimling/marblocks/formats/markdown")]);
await loadBlockPlugins([() => import("@nimling/marblocks/plugins/containers")]);

export function Editor() {
  const [value, setValue] = useState("# Hello\n\nA first paragraph.");
  return <MarBlockEditor value={value} contentType="markdown" onChange={setValue} />;
}
```

### Use the built in overlays

The slash menu, the block menu, mention cards and tooltips are drawn by the editor itself when the host handles no overlay event. `overlayTo` mounts them in a selector or an element of the host instead, as [Overlays](/integration/overlays) describes.

```vue
<MarBlockEditor v-model="value" overlay-to="#overlays" />
```

### Answer the overlays

A host that wants its own components for the overlays handles the events. The editor emits them, as [Overlays](/integration/overlays) describes.

```vue
<MarBlockEditor
  v-model="value"
  @open-overlay="modals.open($event)"
  @close-overlay="modals.close($event)"
  @notify="(severity, summary) => toast(severity, summary)"
/>
```

The Svelte editor takes the same overlay calls as `onopenoverlay`, `oncloseoverlay` and `onnotify`, and the React editor as `onOpenOverlay`, `onCloseOverlay` and `onNotify`.

### Compose the surroundings in Vue

Every slot is empty until the host fills it.

```vue
<MarBlockEditor v-model="value">
  <template #before="{ engine }">
    <MyToolbar :engine="engine" />
  </template>
  <template #aside>
    <MyOutline />
  </template>
  <template #handle="{ dragStart, openMenu }">
    <MyIconButton icon="more-vert" @pointerdown="dragStart" @click="openMenu" />
  </template>
</MarBlockEditor>
```

### Compose the surroundings in Svelte

The same regions are snippets.

```svelte
<MarBlockEditor {value} onchange={(next) => (value = next)}>
  {#snippet before({ engine })}
    <MyToolbar {engine} />
  {/snippet}
  {#snippet aside()}
    <MyOutline />
  {/snippet}
  {#snippet handle({ dragStart, openMenu })}
    <MyIconButton icon="more-vert" onpointerdown={dragStart} onclick={openMenu} />
  {/snippet}
</MarBlockEditor>
```

### Compose the surroundings in React

The same regions are render props.

```tsx
<MarBlockEditor
  value={value}
  onChange={setValue}
  before={({ engine }) => <MyToolbar engine={engine} />}
  aside={() => <MyOutline />}
  handle={({ dragStart, openMenu }) => (
    <MyIconButton icon="more-vert" onPointerDown={dragStart} onClick={openMenu} />
  )}
/>
```

### Mount an engine the host created

A host that needs the engine before the editor mounts creates it with `createBlockEditor` and passes it as `engine`. The content, collaboration and callback props are then left to that engine, and its own config carries the events.

```vue
<script setup lang="ts">
import { MarBlockEditor, createBlockEditor } from "@nimling/marblocks";

const engine = createBlockEditor({ content: "", onOpenOverlay: (overlay) => modals.open(overlay) });
</script>

<template>
  <MyToolbar :engine="engine" />
  <MarBlockEditor :engine="engine" />
</template>
```

## Slots

The regions are slots in Vue, snippets in Svelte and render props in React, under the same names. The table names the Vue slot props. The Svelte snippet takes the same fields as one argument object, and the React render prop receives them as one props object.

| Slot | Props | Where it is drawn | Without the slot |
|---|---|---|---|
| `aside` | `engine` | A direct child of the editor frame, beside the document column | Nothing |
| `before` | `engine` | Inside the document column, above the surface | Nothing |
| `after` | `engine` | Inside the document column, below the surface | Nothing |
| `handle` | `blockId`, `locked`, `dragStart`, `openMenu` | Beside the hovered block | A plain button that drags the block and opens its menu |
| `steps` | `index`, `count`, `previous`, `next`, `goTo` | Below the surface while reading a stepped document | A plain previous and next control |

A slot the host passes empty turns its region off: an empty `handle` slot removes the handle. The document front matter is not drawn unless `showFrontmatter` is set, a prop of the editor and the reader in Vue, Svelte, React (`showFrontmatter`) and the element entry (`showFrontmatter` option); a host that draws its own reads `engine.doc.value.frontmatter`.

## Vue props

The editor takes every host callback of [Host callbacks](/integration/config) as a prop under the same name. These are its own.

| Prop | Type | Default | Description |
|---|---|---|---|
| `modelValue` | `MarDocument \| string` | `""` | The document, or a string read per `contentType` |
| `mode` | `"edit" \| "read"` | `"edit"` | Read mode draws the same engine through [MarBlockReader](./reader) |
| `contentType` | `"json"` or the name of a registered format | `"json"` | How a string value is read and emitted. A name such as `"markdown"` needs its format registered with `loadFormats` |
| `type` | `"document" \| "template"` | | A template sets the edit modes and a document enforces them |
| `engine` | `BlockEngine` | | An engine the host created. The editor then creates none |
| `collab` | `(engine) => MountedCollab` | | Attaches a collaboration binding to the engine, such as `createYBinding` from the collab entry. The editor draws its remote cursors |
| `headingNumbering` | `{ enabled, startLevel }` | | Automatic heading numbers, bindable with `v-model:headingNumbering` |
| `shortcuts` | `boolean` | `true` | Whether the surface handles block selection, undo, redo, move and mark shortcuts |
| `clipboard` | `boolean` | `true` | Whether the surface copies as Markdown and converts pasted Markdown into blocks |
| `dragGhostTo` | `string \| HTMLElement` | `"body"` | Where the drag ghost is mounted |
| `overlayTo` | `string \| HTMLElement` | | Where the built in overlays mount, fixed against the anchor. Unset, they mount on their anchor inside the editor. Without effect while the host handles `open-overlay` |
| `slashCommands` | `SlashMenu` | the default set | The slash menu as JSON: an array of default titles, block kinds and commands, or `{ include, exclude, add }`. [Host callbacks](/integration/config) shows each form |
| `blockOptions` | `BlockOptionsSpec` | | `exclude` removes block menu options by title, and `extend(options, { engine, blockIds })` returns the list the menu shows |
| `readonlyDisplay` | `"link" \| "block"` | `"link"` | How read mode draws audio, video, pdf, file, bookmark, linkPreview, embed and pageBlock. `"block"` draws the full drawing or the registered view. A block whose own `readonlyDisplay` option is set wins, and a block with no source stays a link |
| `resolveWeather` | `(place: { lat, lng }) => Promise<{ temperature, unit?, summary?, icon? } \| null>` | | The reading the weather card shows when it resolves |
| `guards` | `MarBlockGuard[]` | | What blocks may be hidden behind, as `{ id, label, description? }`, offered by the block menu |
| `requestGuard` | `(current) => Promise<MarBlockGuard \| null>` | | Asks the host for a guard, handed the current one or `null`. Resolves to `null` on cancel |
| `createGuarded` | `(id, guard, content) => Promise<boolean>` | | Keeps the blocks being hidden under the id of the guarded block that takes their place, as [Host callbacks](/integration/config) describes |
| `resolveGuarded` | `(id) => Promise<{ guard, content } \| null>` | | The content and the guard of a guarded block. `null` leaves it undrawn |
| `updateGuarded` | `(id, { guard, content }) => Promise<void>` | | Moves a guarded block behind another guard |
| `deleteGuarded` | `(id) => Promise<MarDocument \| string \| null>` | | Lets a guarded block go and hands back its content |

## Vue events

| Event | Payload | Description |
|---|---|---|
| `update:modelValue`, `change` | `value: string` | The document after each change |
| `char-diff` | `diff: number` | The change in character count |
| `section-change` | `{ index, count }` | The current section while reading in steps |
| `update:headingNumbering` | `{ enabled, startLevel }` | The numbering after a change |
| `open-overlay` | `overlay: EditorOverlay` | The editor wants an overlay opened |
| `close-overlay` | `id: string` | The editor wants an overlay closed |
| `notify` | `severity, summary, detail?, timeoutMs?` | The editor has a notice for the person |
| `open-mention`, `open-article`, `open-page-block`, `open-recording` | the reference | A reference was opened |
| `create-page-block`, `rename-page-block` | the page | A page block changed |

## Svelte props and events

The value arrives through `value`, `contentType` and `mode`, and the host callbacks of [Host callbacks](/integration/config) are props under the same names. The events are lower case callback props.

| Callback | Payload | Description |
|---|---|---|
| `onchange` | `value: string` | The document after each change |
| `onopenoverlay` | `overlay: EditorOverlay` | The editor wants an overlay opened |
| `oncloseoverlay` | `id: string` | The editor wants an overlay closed |
| `onnotify` | `severity, summary, detail?, timeoutMs?` | The editor has a notice for the person |
| `onopenmention` | the reference | A mention was opened |
| `onsectionchange` | `{ index, count }` | The current section while reading in steps |

The props `overlayTo`, `slashCommands`, `blockOptions`, `readonlyDisplay`, `resolveWeather`, `guards`, `requestGuard`, `createGuarded`, `resolveGuarded`, `updateGuarded` and `deleteGuarded` are the same as in Vue. The snippets are `aside`, `before`, `after`, `handle` and `steps`.

## React props and events

The value arrives through `value`, `contentType` and `mode`, and the host callbacks of [Host callbacks](/integration/config) are props under the same names. The events are camel case callback props.

| Callback | Payload | Description |
|---|---|---|
| `onChange` | `value: string` | The document after each change |
| `onOpenOverlay` | `overlay: EditorOverlay` | The editor wants an overlay opened |
| `onCloseOverlay` | `id: string` | The editor wants an overlay closed |
| `onNotify` | `severity, summary, detail?, timeoutMs?` | The editor has a notice for the person |
| `onOpenMention` | the reference | A mention was opened |
| `onSectionChange` | `{ index, count }` | The current section while reading in steps |
| `onHeadingNumberingChange` | `{ enabled, startLevel }` | The numbering after a change |

The props `overlayTo`, `slashCommands`, `blockOptions`, `readonlyDisplay`, `resolveWeather`, `guards`, `requestGuard`, `createGuarded`, `resolveGuarded`, `updateGuarded` and `deleteGuarded` are the same as in Vue. The render props are `aside`, `before`, `after`, `handle` and `steps`.

## Exposed

Vue exposes `engine`, `getContent(contentType, options)`, `startExternalDrag(event, { label, insert })` for dragging a new block in from the host's own palette, and the section controls `sectionIndex`, `sectionCount`, `goToSection(index)`, `nextSection()` and `previousSection()`.

Svelte exposes `getEngine()`, `getContent(contentType, options)`, `startExternalDrag` and the section functions.

React exposes the same through the ref: `engine`, `getContent`, `startExternalDrag` and the section controls.

`getContent` writes the document in JSON or in the format registered under the name it is given, with the options of that format: `getContent("markdown")` after `loadFormats` has registered `@nimling/marblocks/formats/markdown`. A name nothing registered throws `No "markdown" format is registered ...` with the import to add.

## Tables

A click on the padding of a cell puts the caret in the cell. The column add and remove pair sits on the top border of the row at the column boundary, and the row pair on the left border of the table. Table, row and cell take no block padding and no block radius. The classes are in [Styling](/integration/styling).

## Layout

The editor takes the width of its container and the height of its content. It brings no inset and no minimum height of its own: the container it is placed in brings the inset. The one room it keeps is a gutter on the left of the document, `--mar-block-gutter`, as wide as the block handle, so the handle stays inside the editor. Read mode and the reader keep the same gutter, so the text stays where it is when the mode changes. The host sizes the container and sets the custom properties of [Styling](/integration/styling) on `.mar-block-editor` where it wants a frame.
