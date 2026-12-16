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

`MarBlockReader` takes the reading subset as props under the same names: `openAsset`, `mentionTypes`, `resolveLinkPreview`, `resolvePoll`, `votePoll`, `resolveWeather`, `readonlyDisplay`, `guards`, `countdownLabels`, `audioSocketUrl` and `createAudioSocket`. The Vue and React readers take `resolveArticle` and `resolveRecordingUrl` as well.

### Choose the slash commands

`slashCommands` takes JSON. Omitted, the menu shows the default set. Every editor entry takes it under the same name.

An array is the whole menu, in order. An entry is the title of a default command, a block kind to place, or a full command with `run`.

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

The default set uses it: Poll requires `createPoll`, Article `searchArticles`, Page `createPageBlock` and Weather `resolveWeather`. Those four are offered only when the host passes their callback.

### Choose how read mode draws linked kinds

`readonlyDisplay` is `"link"` or `"block"`. Omitted, it is `"link"`. It decides, for the whole document, how audio, video, pdf, file, bookmark, linkPreview, embed and pageBlock draw in read mode. [Block views](/integration/views) describes the drawings.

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

`guards` lists what a block may be hidden behind, each as `{ id, label, description? }`. With `guards` or `requestGuard` set, the block menu offers Hide behind: Not hidden, each guard, and New guard when `requestGuard` is set. The chosen guard is kept as the `guard` option of each selected block, its id only. A guarded block draws a small mark at its end, in the editor and in the reader, and hovering the mark shows the label of its guard. A guard id with no entry in `guards` shows the id. What a guard means is the host's: marblocks draws the mark and keeps the id, and hides nothing itself.

```ts
const engine = createBlockEditor({
  guards: [{ id: "elders", label: "Elders" }],
  requestGuard: async () => {
    const guard = await createGuard();
    guards.push(guard);
    return guard;
  },
});
```

`requestGuard` adds the new guard to `guards` before it resolves, so the mark shows its label.

### Read and watch the engine signals

`engine.doc`, `engine.selection`, `engine.editable` and `engine.numbering` are signals, and the engine is framework free. `.value` reads and writes a signal, `subscribe(listener)` returns the function that unsubscribes, and `version` counts the changes.

```ts
const stop = engine.doc.subscribe(() => save(engine.doc.value));
stop();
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
| `requestGuard` | `() => Promise<MarBlockGuard \| null>` | Asks the host for a new guard from the block menu. The selected blocks take it. Resolves to `null` on cancel |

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

## Values

| Field | Type | Description |
|---|---|---|
| `contentType` | `"json" \| "html" \| "markdown"` | How a string value is read and emitted |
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
| `guards` | `MarBlockGuard[]` | What a block may be hidden behind, as `{ id, label, description? }`. The block menu offers them and a guarded block draws a small mark whose hover shows the label |
| `openAsset` | `(assetId) => void` | Opens an asset from a file block |
