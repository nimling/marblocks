---
title: Overlays
description: The built in tooltips, mention cards, block menus and slash menu, and how a host modal system opens and closes them instead.
tags: [overlays, modals, menus, tooltip]
order: 3
---

An overlay is anything that floats above the document: a tooltip, a mention card, a block menu or the slash menu. The engine describes each one and either draws it itself or hands the description to the host. A host that passes no `onOpenOverlay` gets the built in overlays, plain DOM with no framework and no modal system. A host that passes `onOpenOverlay` opens its own component in its own modal system, and the two talk through the listeners the description carries. The Vue, Svelte, React and element editors and the Vue and React readers all follow this rule.

## Usage

### Use the built in overlays

Leave `onOpenOverlay` out. In Vue that means no `@open-overlay` listener. The engine draws the tooltip, the slash menu, the block menu and the mention card as elements with the `mar-overlay` classes of [Styling](/integration/styling).

```vue
<MarBlockEditor v-model="value" />
```

Each overlay is mounted on its anchor inside the editor frame, so it scrolls with the document. The block menu takes focus. ArrowUp, ArrowDown, Enter and Escape drive it, and a pointer press outside closes it. The slash menu and the block menu draw a glyph before each row, in an element with the class `mar-overlay-row-icon`.

### Mount the built in overlays elsewhere

`overlayTo` takes a selector or an element. The built in overlays mount there instead, fixed against the anchor, and follow scroll and resize. Use it to keep the overlays out of the editor frame.

```vue
<MarBlockEditor v-model="value" overlay-to="#overlays" />
```

The prop exists on the Vue, Svelte, React and element editors and on the Vue and React readers. A host that handles `onOpenOverlay` itself is unchanged, and `overlayTo` has no effect there.

### Open and close overlays in the host

The host modal route stays the way to draw overlays with the host's own components.

```ts
import { createBlockEditor, type EditorOverlay } from "@nimling/marblocks";

const bodies = {
  tooltip: MyTooltip,
  mentionCard: MyMentionCard,
  blockMenu: MyBlockMenu,
  slashMenu: MySlashMenu,
};

const engine = createBlockEditor({
  onOpenOverlay: (overlay: EditorOverlay) =>
    modals.open({
      id: overlay.id,
      component: bodies[overlay.type],
      anchor: overlay.anchor,
      placement: overlay.placement,
      props: overlay.props,
      on: "on" in overlay ? overlay.on : undefined,
    }),
  onCloseOverlay: (id) => modals.close(id),
});
```

### Open overlays from the mounted components

`MarBlockEditor` and the Vue `MarBlockReader` emit the same two calls as `open-overlay` and `close-overlay`.

```vue
<MarBlockEditor
  v-model="value"
  @open-overlay="openOverlay"
  @close-overlay="modals.close"
/>
```

### Tell the engine an overlay closed

A `blockMenu` overlay carries `on.close`. The host calls it once the menu is gone, whichever way it closed. The engine answers with `onCloseOverlay` for the same id, so closing an id that is already gone does nothing.

### Mount an overlay inside the editor

The anchor of a block menu, a slash menu and a mention card is an element inside the editor frame, placed on the handle, the caret or the mention and sized like it. It does not clip what is inside it. A host that mounts its popup in the anchor gets a popup that scrolls with the document. A host that positions against the rectangle of the anchor keeps working as before.

```ts
const openOverlay = (overlay: EditorOverlay) => {
  if (!(overlay.anchor instanceof HTMLElement)) return;
  const menu = document.createElement("div");
  menu.className = "my-menu";
  overlay.anchor.replaceChildren(menu);
};
```

The popup is placed with its own styles, such as `position: absolute` and `top: 100%` for a menu below the anchor.

## The overlay description

Every overlay carries these fields.

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Names the overlay. `onCloseOverlay` receives the same id |
| `type` | `"tooltip" \| "mentionCard" \| "blockMenu" \| "slashMenu"` | Which body the host mounts |
| `anchor` | `HTMLElement`, a rect or a function returning a rect | Where the overlay attaches. For a block menu, a slash menu and a mention card it is an element inside the editor |
| `placement` | `{ side, align?, offset? }` | The side of the anchor, the alignment and the distance |
| `backdrop` | `"none" \| "invisible"` | Whether a click outside closes the overlay |
| `dismissOnEscape` | `boolean` | Whether the host closes the overlay on Escape |
| `props` | per type | What the body shows |
| `on` | per type | The listeners the body calls back |

## Overlay types

### Tooltip

`props.text` is the label. The engine opens it on pointer enter and closes it on pointer leave.

### Mention card

The card of a mention, a link or an inline image under the pointer.

| Prop | Type | Description |
|---|---|---|
| `title` | `string` | The label of the mention or the title of the link |
| `description` | `string` | The preview text |
| `image` | `string` | The preview image url |
| `type` | `string` | The mention type or the site name |
| `icon` | `string` | The icon name |
| `clickable` | `boolean` | Whether the card navigates |
| `onEnter` | `() => void` | Call when the pointer enters the card |
| `onLeave` | `() => void` | Call when the pointer leaves the card |
| `onNavigate` | `() => void` | Call when the card is clicked |
| `onMore` | `(anchor: HTMLElement) => void` | Call from the more button. The engine opens a block menu on that anchor |
| `onDragStart` | `(ev: PointerEvent) => void` | Call from the drag grip. Set while the document is editable |

### Block menu

The option menu of one or more blocks, and the more menu of a mention card.

| Field | Type | Description |
|---|---|---|
| `props.options` | `BlockOption[]` | The options. Each one runs, offers choices or takes an input |
| `props.count` | `number` | How many blocks the options reach |
| `on.close` | `() => void` | Call when the menu has closed |

### Slash menu

The suggestion list under the caret after `/` or `@`.

| Field | Type | Description |
|---|---|---|
| `props.state` | `SuggestState` | A reactive object with `items`, `selectedIndex` and `loading`. The engine updates it while the person types. Vue and Svelte track it. A React host re renders from `props.subscribe` |
| `props.subscribe` | `(listener: () => void) => () => void` | Calls the listener after each change of `props.state` and returns the function that unsubscribes. A React body calls it in an effect to re render |
| `on.select` | `(index: number) => void` | Call when a row is chosen |
| `on["update:selectedIndex"]` | `(index: number) => void` | Call when the pointer moves the active row |

While the menu is open, ArrowUp, ArrowDown, Enter and Escape drive it and never reach the text. The engine handles them itself, in the built in menu and in a host body alike.
