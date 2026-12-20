---
title: Upgrading to 2.0
description: Every break from 0.1.x to 2.0 with what replaces it, and every addition. The reader and the editor are separate, the only native format is JSON, and a block kind other than the standard Markdown blocks comes from a block plugin.
tags: [upgrade, breaking, reader, formats, plugins, settings]
order: 8
---

2.0 splits the package along four lines. The reader has its own engine, drawing, entries and stylesheet. JSON is the only format the package reads and writes by itself. Every other format is a plugin the host registers. Every block kind other than the standard Markdown blocks is added by a block plugin, and each block plugin declares the settings of its blocks. A document in JSON loads as it did: the shape of a block, `options`, `attr`, `edit`, `read` and the font fields are unchanged.

## The reader is separate

The reader reaches no editor module. A test walks the import graph of each reader entry and fails on one.

| Entry | Import |
|---|---|
| Vue | `@nimling/marblocks/reader`, stylesheet `@nimling/marblocks/dist/reader/style.css` |
| Svelte | `@nimling/marblocks/svelte/reader`, stylesheet `@nimling/marblocks/dist/reader/svelte/style.css` |
| React | `@nimling/marblocks/react/reader`, stylesheet `@nimling/marblocks/dist/reader/react/style.css` |
| Element | `@nimling/marblocks/element/reader`, stylesheet `@nimling/marblocks/dist/reader/element/style.css` |

The stylesheet of an editor entry still holds the reader rules and the editor rules, so an editor entry loads one file as before. The reader stylesheet holds no editor rule: no handle, drag ghost, selection, remote cursor, slash menu, block menu, table edge buttons, source field or placeholder.

| Before | After |
|---|---|
| The reader mounted an editor engine with `editable` off | `createReaderEngine(content, config)` makes a `ReaderEngine` with the document, the heading numbering, the config and the document `redraw` signal. An editor engine satisfies the same type, so a host that has one can still hand it over |
| `MarBlockReader` `collab` prop and `createYBinding` on a reader | Removed. A reader follows a live document through `value`, or through `engine.applyRemoteDoc(doc)` on a `ReaderEngine` the host holds |
| `MarBlockReader` `notify` event, `onNotify` | Removed. The reader card of a mention or a link has no options button, so nothing copies a link |
| `open-overlay` and `onOpenOverlay` of a reader carried any `EditorOverlay` | They carry a `ReaderOverlay`: `tooltip` or `mentionCard` |
| `engine` slot scope and handle field of a reader are a `BlockEngine` | A `ReaderEngine` |
| The Vue, Svelte and React editors in read mode drew an editor tree | They embed the reader, so a read mode page draws as the reader does |
| `mountBlockReader` in the element entry mounted the editor in read mode, with `getMarkdown`, `getHTML` and `startExternalDrag` on the handle | `mountBlockReader` of `@nimling/marblocks/element/reader`, a `BlockReaderHandle` with `engine`, `update`, the section calls and `destroy` |
| `createReaderSurface(engine)` of `interaction/editorSurface` opened a mention card with options and drag | `createReaderSurface(engine)` of the reader: a click opens a mention, a hover opens a card without options |
| `renderBlockNode` drew every block for both | The editor keeps `renderBlockNode`. The reader draws with `drawBlockNode(engine, block, state)` and `drawBlockTree`, over the shared drawing of `render/blocks`, which has no editing branch of its own |
| `RenderTree.engine` was a `BlockEngine` | A `ReaderEngine`. An editor takes the engine of a nested document through `treeEngine(engine, node)` |
| `EditorConfig` held every callback | `EditorConfig extends ReaderConfig`. The fields the reader reads are `ReaderConfig`: `contentType`, `type`, `mentionTypes`, `openAsset`, `resolveLinkPreview`, `resolveArticle`, `resolvePoll`, `votePoll`, `countdownLabels`, `resolveRecordingUrl`, `resolveWeather`, `readonlyDisplay`, `resolveGuarded`, `audioSocketUrl`, `createAudioSocket`, `onOpenOverlay`, `onCloseOverlay`, `onOpenRecording`, `onOpenMention`, `onOpenPageBlock`, `onOpenArticle` |
| `MentionCardProps.onMore` was required | Optional. The card draws the options button only when it is set |
| `src/blockedit.css`, one file | `src/styles/reader.css` and `src/styles/editor.css` |

A host that mounts both an editor and a reader of one framework loads the editor entry and the reader entry. Each bundle keeps its own block kind registry, so call `loadBlockPlugins` from each entry you mount.

The Vue reader entry also exports `NodeViewWrapper` and `NodeViewContent`, with `registerBlockView`, so a Vue block view draws in a host that loads only the reader. Each bundle has its own `NodeViewContent` and its own drawing, so a view registered on the reader entry uses the components of the reader entry.

## Formats are plugins

JSON is read and written by the package. Markdown, YAML, HTML and email are formats a host registers.

```ts
import { loadFormats } from "@nimling/marblocks";

await loadFormats([
  () => import("@nimling/marblocks/formats/markdown"),
  () => import("@nimling/marblocks/formats/yaml"),
]);
```

| Before | After |
|---|---|
| `contentType` was `json`, `yaml`, `html` or `markdown`, each built in | `contentType` is `json` or the name of a registered format. A name nothing registered throws `No "markdown" format is registered ...` with the import to add. The default is still `json` |
| `marDocumentToMarkdown`, `marDocumentFromMarkdown`, `marBlocksFromMarkdown`, `marBlockToMarkdown`, `marBlockRangeToMarkdown`, `MarkdownWriteOptions`, `MARKDOWN_FENCED_BLOCKS` from the entries and `core` | `@nimling/marblocks/formats/markdown` |
| `marDocumentToYaml`, `marDocumentFromYaml` | `@nimling/marblocks/formats/yaml` |
| `marDocumentToHtml`, `marDocumentFromHtml`, `marBlocksFromHtml`, `serializeBlock` | `@nimling/marblocks/formats/html` |
| `marDocumentToEmailHtml`, `MarEmailOptions` | `@nimling/marblocks/formats/email` |
| `serializeInline`, `escapeText`, `escapeAttr`, `mentionDeclared`, `renderAttrs` | Still in `core`, from `render/inline`, since the reader draws text with them |
| `inlineOf` in `core` | Not exported. The editor and the HTML format use it inside the package |
| `engine.getMarkdown()`, `getHTML()`, `getYAML()` | `engine.getContent("markdown")`, `getContent("html")`, `getContent("yaml")`, each taking the options of its format |
| `getMarkdown` and `getHTML` on the Vue expose, the React handle, the Svelte component and the element handle | `getContent(contentType, options)` |
| Copy wrote Markdown and paste read it | The same, through the format named by `EditorConfig.clipboardFormat`, `markdown` by default. With no such format registered, the browser handles copy and paste |
| The Svelte entry exported `marDocumentToHtml`, `marDocumentFromMarkdown`, `marDocumentToMarkdown`, `marDocumentFromYaml`, `marDocumentToYaml` | It exports the registry: `registerFormat`, `loadFormats`, `getFormat`, `hasFormat`, `formatNames` |
| `marDocumentFromContent(value, contentType)` read the four built in types | It reads JSON, or the format registered under `contentType` |

A format is a `MarFormat`: a `name`, then any of `read`, `write`, `readBlocks` for pasted text, `writeRange` for a partial copy, and `blockPlugin`, which the registry calls with every block plugin registered before and after the format, so a format keeps its own copy of the kinds. The format modules carry their own copy of the model, and learn the kinds of a host's block plugins that way.

## Block kinds come from plugins

The base is the standard Markdown blocks: paragraph, heading, title, quote, the lists and task list, code, html, rule, image, the table, and the `guarded` block the host guards use. Every other kind is added by a plugin. A kind the model does not know is dropped when a document is read, so register the plugins of the kinds a document holds before it is read.

| Plugin | Import | Kinds |
|---|---|---|
| containers | `@nimling/marblocks/plugins/containers` | callout, toggle, section, columnList, column, features, feature, actions, cards, codeGroup, tabs, tab, component |
| media | `@nimling/marblocks/plugins/media` | video, audio, pdf, file, embed, bookmark, linkPreview, map, imageGrid, meetingNotes |
| data | `@nimling/marblocks/plugins/data` | tableOfContents, pageBlock, article, weather, countdown, poll |
| inputs | `@nimling/marblocks/plugins/inputs` | textInput, choiceInput, ratingInput |
| document | `@nimling/marblocks/plugins/document` | template, break |
| layout | `@nimling/marblocks/plugins/layout` | verticalSplit, horizontalSplit, splitPane |
| all | `@nimling/marblocks/plugins/all` | The six plugins above as one list, `allBlockPlugins` |

```ts
import { loadBlockPlugins, registerBlockPlugin } from "@nimling/marblocks";
import { allBlockPlugins } from "@nimling/marblocks/plugins/all";

await loadBlockPlugins([() => import("@nimling/marblocks/plugins/media")]);
for (const plugin of allBlockPlugins) registerBlockPlugin(plugin);
```

## Settings are declared by the plugin

A plugin lists the settings of its blocks. A block of a kind has the settings its plugin declares for all its blocks, `shared`, then the settings of its kind. The styling settings, `class` and `variables` in `block.attr`, are declared by every plugin through `stylingSettings`. A drawing reads the class and the variables of a block by the setting `role`, not by the name.

```ts
const plugin: MarBlockPlugin = {
  name: "notes",
  shared: stylingSettings,
  blocks: {
    note: {
      category: "data",
      contentShape: "delta",
      settings: [{ name: "tone", type: "choice", choices: ["calm", "loud"], default: "calm" }],
    },
  },
};
```

| Before | After |
|---|---|
| `BlockDef.defaults`, an object | `BlockDef.settings`, a list of `BlockSettingDef`. The starting options are the `default` of each setting stored in `options` |
| `registerBlockKind(kind, def, flow)` | `registerPluginKinds(plugin)`, which `registerBlockPlugin` calls |
| `childKinds` was a list or `*`, and the flow list was fixed in the schema | `childKinds` is a list, `*` or `flow`. A kind with `flow: true` joins the flow list |
| `READONLY_LINK_TYPES`, a fixed set | `readsAsLink(kind)`, true for the kinds that declare a `readonlyDisplay` setting: audio, video, pdf, file, bookmark, linkPreview, embed, pageBlock |
| `blockHook` read `attr.class` and `attr.variables` by name | It reads the settings with the roles `class` and `variables`, wherever the plugin stores them |
| `blockSpecs` held the HTML form of every kind, and the attribute builders were in `domSpec` | `blockSpecs` holds the standard blocks, and each plugin carries its `html`. The builders are in `plugins/attrs` |
| A fence kind was listed in the Markdown format | A plugin lists `fenced`, and the format learns it through `blockPlugin` |

Added: `BlockSettingDef`, `blockSettings(kind)`, `findSetting`, `kindsWithSetting(name)`, `settingDefaults`, `stylingSettings`, `readonlyDisplaySetting`, `onBlockPlugin`, `blockPlugins`, and on `SchemaSpec` the fields `plugin` and `settings`.

## The code of a kind is in its plugin

Each block plugin carries the code of its kinds as well as their data: the drawing, the Markdown reading and writing, the email form, the block menu, the slash commands and, for Svelte, the views. The shared code holds the standard Markdown blocks and the hooks a plugin fills. A kind that no loaded plugin draws is drawn as a bare element, a fence no plugin reads is text, and a block menu has only the entries of the standard blocks, so load the plugins of the kinds a page uses in every entry that mounts it. A test registers a plugin into an empty registry and checks that drawing, Markdown and the menu change.

| Hook of `MarBlockPlugin` | What it holds |
|---|---|
| `draw(kit)` | A function per kind that returns the render nodes the four drawing entries draw. The entry hands the plugin its own helpers and host data store as `kit`, so a plugin bundle imports nothing from the package at run time and one copy of them is used |
| `readAs` | How a kind reads as a link: icon, label, link and whether it has a source to show as a block |
| `viewOptions` | What a registered view of a kind is given from the config |
| `readerDraws` | Kinds the reader draws with the shared drawing when its config allows it, such as weather with a resolver |
| `markdown` | `write` per kind in the forms `natural`, `standard` and `custom`, `fence` to read a fence by name and `alert` to read `> [!NAME]`. The Markdown format takes them in when it learns the plugin |
| `email` | `(kit)` returning a writer per kind. The email format takes them in when it learns the plugin |
| `menu` | Parts of the block menu: `shared` for the options every block carries, `group` for a selection that is all of several kinds, and one per kind otherwise. A part adds to `ctx.options` with the builders of the base menu |
| `slash` | Entries with a `kind`, or with a `run`. A spec takes `edit`, `layout`, `media` and `options` as a function of where the block goes |
| `mediaOptions` | The options a media asset sets on a kind that keeps more than `src` |

A kind states what it is to the editor and the reader in its `BlockDef`: `role` is `nest`, `columns`, `column`, `section` or `pageBreak`, `dropWhenEmpty` removes it when it holds no blocks, `wrapWith` names the kind that wraps what is dropped into it, and `templateRoot` marks the kind a template document is made of. `BlockSpec.optionsAttr` names the attribute that holds all the options as JSON, which `component` uses.

The Svelte views of the plugins are their own modules, since a view cannot be framework free:

```ts
import { loadBlockViews } from "@nimling/marblocks/svelte/reader";

await loadBlockViews([
  () => import("@nimling/marblocks/plugins/containers/svelte"),
  () => import("@nimling/marblocks/plugins/data/svelte"),
]);
```

`containers`, `media`, `data`, `inputs` and `document` have one. The reader of a Svelte host calls `loadBlockViews` as well as `loadBlockPlugins`. The module imports nothing but `svelte`: a view is handed the reader's context, icon, tree and portal as the prop `kit`.

| Before | After |
|---|---|
| The Svelte reader drew callout, toggle, section, feature, actions, tabs, code group, component, break, template, image grid, table of contents, rating input, poll, countdown and meeting notes with views of its own | Only `html` and `image` are built in. The rest come from `loadBlockViews` of the plugin's `/svelte` module, and a kind with no view is drawn by the shared drawing |
| `marBlockEditorDefaultCommands` held every slash command | It holds the standard blocks. `resolveSlashCommands(undefined)` adds the commands of the loaded plugins |
| `marBlockEditorDefaultGroups`, a list | `marBlockEditorGroups()`, a function, which leaves out the commands of a plugin that is not loaded |
| `columnsBlock()` of `commands` | Removed. `columnList` declares `scaffold: ["column", "column"]` and the Columns command is a spec |
| `> [!NOTE]` in Markdown was a callout | A callout when the containers plugin is loaded, a quote otherwise. Fences such as `:::tabs` and `:::video` are the same |
| `readonlyMeta(block)` of `render/nodeProps` | `blockReadAs(kind)?.meta(block)` |
| `getMediaOptions(kind, asset)` knew `file` and `pdf` | The media plugin gives those two, and any other kind gets `{ src }` |
| `SlashCommandSpec.options` was an object | An object or a function of the slash context and `SlashKit` |
| The HTML of a `component` carried only its type and `data-embed` | The same shared attributes as every block, such as the edit mode |

What is not a plugin hook: the media kinds a host is asked for through `requestMedia` (`image`, `video`, `audio`, `pdf`, `file`) stay the host contract in `MarMediaKind`, and `ARTICLE_TEASER_LIMIT` stays in `core`, read by the article drawing and email through the kit. The workshop stories under `.nimpress/components` that draw those kinds, or read a `contentType` string, register the plugins and formats they need.

## Additions

| Addition | Where |
|---|---|
| Reader entries and stylesheets | The table above |
| `createReaderEngine`, `ReaderEngine`, `ReaderConfig`, `ReaderOverlay`, `createMountedReader`, `createReaderSurface`, `createReaderOverlays`, `drawBlockNode`, `drawBlockTree`, `readerTextAttrs`, `createReaderText` | Every reader entry |
| The format registry: `registerFormat`, `loadFormats`, `getFormat`, `hasFormat`, `formatNames`, `requireFormat`, `MarFormat`, `MarFormatSource` | `core`, the Vue entry through `core`, the Svelte entry, every reader entry |
| `engine.getContent(contentType, options)` | `BlockEngine` |
| `useMarInputAnswers`, `marInputKey`, `MAR_INPUT_ANSWERS`, `MarInputAnswers` | The Vue entry and the Vue reader entry |
| `EditorConfig.clipboardFormat` | Editor entries |
| The block plugins and their settings | The tables above |
| `@nimling/marblocks/formats/markdown`, `yaml`, `html`, `email` | Subpaths |

## One view in both entries

The injection keys a view reads are shared across bundles with `Symbol.for`, so one view component draws under the editor entry and under the reader entry whichever one it imports from. `BLOCK_CHILDREN` is `Symbol.for("marblocks.blockChildren")`, `MAR_INPUT_ANSWERS` is `Symbol.for("marblocks.inputAnswers")`, the Svelte reader context is `Symbol.for("marblocks.blockReader")`, and the React `useBlockChildren` context is one object kept under `Symbol.for("marblocks.blockChildrenContext")`. The block view, block part and format registries stay one per entry on purpose. Register a view on the entry that draws it.
