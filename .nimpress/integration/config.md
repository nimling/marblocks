---
title: Host callbacks
description: The config fields the engine calls to ask the host for data, such as search results, media, dates, coordinates and polls.
tags: [config, callbacks, media, mentions, polls]
order: 1
---

A host callback is a field on the engine config that the engine calls when it needs something only the host has. Each returns its answer, most of them as a promise. A field the host leaves out turns the feature that needs it off.

## Usage

### Pass the callbacks to the engine

```ts
import { createBlockEditor } from "@nimling/marblocks";

const engine = createBlockEditor({
  searchMentions: (query) => api.searchPeople(query),
  requestMedia: (kind, current) => openMediaPicker(kind, current),
  requestDate: (current, anchor) => openDatePicker(current, anchor),
  resolveCoordinates: (address) => geocode(address),
});
```

### Pass the callbacks to the mounted editor

`MarBlockEditor` takes every callback on this page as a prop under the same name and hands it to the engine it creates.

```vue
<MarBlockEditor
  v-model="value"
  :search-mentions="searchPeople"
  :request-media="openMediaPicker"
  :request-date="openDatePicker"
/>
```

### Pass the callbacks to a reader

A reader has its own engine, made by `createReaderEngine(content, config)` from `@nimling/marblocks/reader`, and takes `ReaderConfig`, the subset of the editor config that drawing a document needs. `EditorConfig` extends `ReaderConfig`, so the fields below keep one name in both.

| Field | Description |
|---|---|
| `contentType`, `type` | How a string value is read, and the document type |
| `mentionTypes`, `onOpenMention` | The mention types the host opens, and the call that opens one |
| `openAsset`, `resolveLinkPreview`, `resolveArticle`, `resolvePoll`, `votePoll`, `resolveRecordingUrl`, `resolveWeather`, `resolveGuarded` | The lookups the blocks make |
| `readonlyDisplay`, `countdownLabels` | How linked kinds draw, and the countdown labels |
| `audioSocketUrl`, `createAudioSocket` | The recorder socket |
| `onOpenOverlay`, `onCloseOverlay` | The host's own drawing of a reader overlay, which is a `ReaderOverlay`: `tooltip` or `mentionCard` |
| `onOpenRecording`, `onOpenPageBlock`, `onOpenArticle` | What a click on a recording, a page block or an article opens |

`MarBlockReader` takes these as props under the same names. A host that wants the document engine of a reader holds a `ReaderEngine`, and a reader follows a live document through `value`, or through `engine.applyRemoteDoc(doc)`. The reader has no `collab` prop and no `notify` event, and the card of a mention or a link has no options button.

### Choose the slash commands

`slashCommands` takes JSON. Omitted, the menu shows the default set. Every editor entry takes it under the same name.

An array is the whole menu, in order. An entry is the title of a default command, a block kind to place, or a full command with `run`. A kind a block plugin adds is placed only once its [plugin](/integration/plugins) is registered, and the entries a plugin lists in `slash` join the default set when it is registered.

```json
[
  "Heading 1",
  "Bulleted list",
  { "title": "Warning", "kind": "callout", "options": { "variant": "warning" }, "icon": "info", "description": "A highlighted warning", "keywords": ["note", "alert"] }
]
```

An object edits the default set. `include` keeps only the named default titles, `exclude` removes default titles, and `add` appends entries of the same shapes as the array.

```json
{
  "exclude": ["Video", "Audio"],
  "add": [{ "title": "Rule", "kind": "break", "icon": "minus", "keywords": ["line", "divider"] }]
}
```

The `break` kind of that example is added by the `document` plugin, so the entry places it once that plugin is registered.

A full command is the host's own code and takes `title`, `icon`, `description`, `keywords`, `requires` and `run({ engine, blockId })`.

```ts
const slashCommands = [
  "Heading 1",
  { title: "Today", icon: "calendar", run: ({ engine, blockId }) => insertToday(engine, blockId) },
];
```

### Hold a command back until its binding exists

`requires` on a full command and on a JSON entry names config fields. The slash menu leaves the command out while any named field is not configured, so the menu never offers what would do nothing.

```json
{ "title": "Vote", "kind": "poll", "icon": "chart", "requires": ["createPoll", "resolvePoll"] }
```

The default set uses it, for the kinds of the `data` plugin: Poll requires `createPoll`, Article `searchArticles`, Page `createPageBlock` and Weather `resolveWeather`. Those four are offered only when the host passes their callback.

### Choose how read mode draws linked kinds

`readonlyDisplay` is `"link"` or `"block"`. Omitted, it is `"link"`. It decides, for the whole document, how the kinds that declare a `readonlyDisplay` setting draw in read mode: audio, video, pdf, file, bookmark, linkPreview, embed and pageBlock, which the `media` and `data` plugins add. [Block views](/integration/views) describes the drawings.

```ts
const engine = createBlockEditor({ readonlyDisplay: "block" });
```

### Shape the block menu

`blockOptions` edits the options of the block menu. `exclude` removes options by title. `extend` receives the options the menu would show and the scope, and returns the list it shows.

```ts
const blockOptions = {
  exclude: ["Delete"],
  extend: (options, { engine, blockIds }) => [
    ...options,
    { title: "Share", icon: "link", run: () => share(engine, blockIds) },
  ],
};
```

### Hide a block behind a guard

Any block can be hidden behind a guard. A guarded block stands in for the blocks the host keeps out of the document, in their place, whatever kind of block holds them: the root, a list, a table row, a column or a tab. The document holds only the guarded block and its id; the hidden content and the guard it is hidden behind live with the host. What a guard means is the host's: marblocks keeps the id, draws what the host answers and hides nothing itself.

The callbacks are shaped like the poll's: `createGuarded`, `resolveGuarded`, `updateGuarded` and `deleteGuarded` keep the guarded block with the host under its block id, as `createPoll`, `resolvePoll` and `updatePoll` keep a poll, and `requestGuard` asks the host for a guard, as `requestMedia` and `requestDate` ask for an asset and a date. `guards` lists what blocks may be hidden behind, each as `{ id, label, description? }`.

With `createGuarded` and `guards` or `requestGuard` set, the block menu offers Hide behind: Not hidden, each guard, and New guard when `requestGuard` is set. It is one of the menu's own options, so `blockOptions` removes it with `exclude: ["Hide behind"]` and moves or wraps it in `extend`, as any other.

1. Choosing a guard cuts the selected blocks into a document of their own and calls `createGuarded(id, guard, content)` with the id of the guarded block that takes their place. Resolving `true` puts the guarded block where the first of them stood.
2. A guarded block is content locked, `edit: "lockContent"`: it moves, but its content is read only and its menu holds Hide behind and Delete. Another guard there calls `updateGuarded(id, { guard, content })`. Not hidden calls `deleteGuarded(id)`, which lets it go and hands the content back, and the blocks return in its place.
3. `resolveGuarded(id)` answers `{ guard, content }`. The guarded block draws the content read only, laid out as the blocks would be in its place, with a dot past the end of its first block, and its title is the guard's label. Answered `null`, the block draws nothing, in the editor and in the reader.

Hiding and showing rewrite the undo history, and clear the undo stack of a collaboration binding, so an undo never brings hidden blocks back into the document. Deleting a guarded block, or a block that holds one, from the block menu or with Backspace or Delete on a block selection calls `deleteGuarded` first, so the host lets go of what it hid, and then drops the block.

```ts
const hidden = new Map();
const engine = createBlockEditor({
  guards: [{ id: "elders", label: "Elders" }],
  requestGuard: (current) => createGuard(current),
  createGuarded: async (id, guard, content) => (hidden.set(id, { guard, content }), true),
  resolveGuarded: async (id) => hidden.get(id) ?? null,
  updateGuarded: async (id, patch) => void hidden.set(id, patch),
  deleteGuarded: async (id) => {
    const held = hidden.get(id);
    hidden.delete(id);
    return held?.content ?? null;
  },
});
```

Inside Vue and Svelte a `.value` read is tracked by the framework, so a template, a `computed` or an `$effect` that reads it runs again on change. `watch` takes a getter, so `watch(engine.doc, ...)` does not work.

```ts
import { watch } from "vue";

watch(() => engine.doc.value, (doc) => save(doc));
```

In React a `.value` read is not tracked. `useSignals(...signals)` from the React entry re renders the component on change.

```tsx
import { useSignals } from "@nimling/marblocks/react";

function WordCount({ engine }) {
  useSignals(engine.doc);
  return <span>{engine.doc.value.root.length}</span>;
}
```

## Requests

A request asks the host to let the person choose something.

| Field | Signature | Description |
|---|---|---|
| `requestMedia` | `(kind, current?) => Promise<MarMediaAsset \| null>` | Opens the host media picker for an image, video, audio, pdf or file. Resolves to `null` on cancel |
| `requestDate` | `(current, anchor?) => Promise<Date \| null \| undefined>` | Opens the host date and time picker for the countdown target. Resolves to `undefined` on cancel and `null` to clear |
| `uploadFile` | `(file, documentId?) => Promise<AssetRef>` | Stores a dropped or pasted file and resolves to its asset |
| `createPageBlock` | `(name) => Promise<PageRef \| null>` | Creates a page when a page block is inserted |
| `createPoll` | `(question, options) => Promise<PollRef \| null>` | Creates the poll behind a poll block |
| `requestGuard` | `(current) => Promise<MarBlockGuard \| null>` | Asks the host for a guard, handed the one the block is hidden behind or `null`. The selected blocks are hidden behind it. Resolves to `null` on cancel |
| `createGuarded` | `(id, guard, content) => Promise<boolean>` | Keeps the blocks being hidden behind a guard under the id of the guarded block that takes their place. `false` keeps them in the document |

## Searches

| Field | Signature | Description |
|---|---|---|
| `searchMentions` | `(query) => Promise<MentionItem[]>` | Suggestions after `@` |
| `searchPages` | `(query) => Promise<PageRef[]>` | Suggestions for a page block |
| `searchArticles` | `(query) => Promise<MarArticleBlockRef[]>` | Suggestions for an article block |

## Lookups

| Field | Signature | Description |
|---|---|---|
| `resolveLinkPreview` | `(url) => Promise<Record<string, unknown>>` | Title, description and image of a link, for bookmark blocks and link cards |
| `resolveArticle` | `(articleId) => Promise<MarArticleBlockRef>` | The current entry of an article block |
| `resolvePoll` | `(pollId) => Promise<PollData>` | Question, options and tallies of a poll |
| `votePoll` | `(pollId, optionIndex) => Promise<PollData>` | Casts a vote and returns the tallies |
| `updatePoll` | `(pollId, patch) => Promise<void>` | Stores an edited question or option list |
| `resolveCoordinates` | `(address) => Promise<Coordinates \| null>` | Latitude and longitude of an address, for the map block |
| `resolveWeather` | `(place: { lat, lng }) => Promise<{ temperature, unit?, summary?, icon? } \| null>` | The reading for the weather block. The weather card shows the reading when it resolves |
| `resolveRecordingUrl` | `(recId) => string` | The audio url of a recording, for the download option of the recorder block |
| `resolveGuarded` | `(id) => Promise<{ guard, content } \| null>` | The content and the guard of a guarded block. `null` leaves the block undrawn |
| `updateGuarded` | `(id, { guard, content }) => Promise<void>` | Moves a guarded block behind another guard |
| `deleteGuarded` | `(id) => Promise<MarDocument \| string \| null>` | Lets a guarded block go and hands back its content, which returns to the document. `null` keeps it hidden |

## Values

| Field | Type | Description |
|---|---|---|
| `contentType` | `"json"` or the name of a registered format | How a string value is read and emitted. JSON is native, and a name such as `"markdown"`, `"yaml"` or `"html"` needs its [format](/integration/markdown) registered, or reading throws `No "markdown" format is registered ...` with the import to add. Omitted, `"json"` |
| `clipboardFormat` | `string` | The format copy writes and paste reads. Omitted, `"markdown"`, and the browser handles copy and paste when no such format is registered |
| `type` | `"document" \| "template"` | A template sets the edit modes and a document enforces them |
| `placeholder` | `string` | Hint on an empty paragraph |
| `slashCommands` | `SlashMenu` | The command set of the slash menu, as an array of entries or an object with `include`, `exclude` and `add`. Omitted, the default set |
| `blockOptions` | `BlockOptionsSpec` | `exclude` removes block menu options by title, and `extend(options, { engine, blockIds })` returns the list the menu shows |
| `overlayTo` | `string \| HTMLElement` | A selector or an element where the built in overlays mount, as [Overlays](/integration/overlays) describes |
| `mentionTypes` | `string[]` | The mention types the host opens. A mention of any other type stays inert |
| `audioSocketUrl` | `string` | Socket endpoint of the recorder block |
| `createAudioSocket` | `() => WebSocket` | Factory for the recorder socket |
| `countdownLabels` | `CountdownLabels` | Translated unit labels of the countdown block |
| `readonlyDisplay` | `"link" \| "block"` | How read mode draws audio, video, pdf, file, bookmark, linkPreview, embed and pageBlock for the whole document. Omitted, `"link"`. `"block"` draws the full drawing or the registered view. A block whose own `readonlyDisplay` option is set wins, and a block with no source stays a link |
| `guards` | `MarBlockGuard[]` | What blocks may be hidden behind, as `{ id, label, description? }`, offered by the block menu |
| `openAsset` | `(assetId) => void` | Opens an asset from a file block |
