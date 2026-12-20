---
title: Block plugins
description: A block plugin adds block kinds to the model with the settings each declares, the HTML form, the custom Markdown fences and the slash menu, and loads lazily. The package ships six, and a host writes its own.
tags: [plugins, blocks, settings, layout, split]
order: 6
---

The base of the model is the standard Markdown blocks: paragraph, heading, title, quote, the lists and task list, code, html, rule, image, the table, and the `guarded` block the host guards use. Every other block kind is added by a block plugin. A plugin is plain data: the kinds it adds, the settings of each, the HTML form every drawing entry draws, the kinds written as custom Markdown fences, and the slash menu entries. Vue, Svelte, React and the element entry draw a plugin's blocks from that data, so a plugin has no code per entry.

## The plugins the package ships

| Plugin | Import | Kinds |
|---|---|---|
| containers | `@nimling/marblocks/plugins/containers` | callout, toggle, section, columnList, column, features, feature, actions, cards, codeGroup, tabs, tab, component |
| media | `@nimling/marblocks/plugins/media` | video, audio, pdf, file, embed, bookmark, linkPreview, map, imageGrid, meetingNotes |
| data | `@nimling/marblocks/plugins/data` | tableOfContents, pageBlock, article, weather, countdown, poll |
| inputs | `@nimling/marblocks/plugins/inputs` | textInput, choiceInput, ratingInput |
| document | `@nimling/marblocks/plugins/document` | template, break |
| layout | `@nimling/marblocks/plugins/layout` | verticalSplit, horizontalSplit, splitPane |
| all | `@nimling/marblocks/plugins/all` | The six plugins above as one list, `allBlockPlugins` |

## Registering

```ts
import { loadBlockPlugins, registerBlockPlugin } from "@nimling/marblocks";
import { allBlockPlugins } from "@nimling/marblocks/plugins/all";

await loadBlockPlugins([() => import("@nimling/marblocks/plugins/media")]);

for (const plugin of allBlockPlugins) registerBlockPlugin(plugin);
```

A source is a plugin object or a lazy import of one. Await `loadBlockPlugins` before a document that holds the blocks is read, since a kind the model does not know is dropped. `registerBlockPlugin` is synchronous and ignores a plugin whose `name` is already registered. `hasBlockPlugin(name)` and `blockPlugins()` read what is registered.

The Vue, Svelte, React and element entries and every reader entry export the registry from their own bundle, and each bundle registers into its own block kind registry. A host that mounts an editor and a reader calls `loadBlockPlugins` from each entry it mounts. A format registered with [`loadFormats`](/integration/markdown) learns the kinds of every plugin registered before and after it.

## The plugin

```ts
import { stylingSettings, type MarBlockPlugin } from "@nimling/marblocks";

const notes: MarBlockPlugin = {
  name: "notes",
  shared: stylingSettings,
  blocks: {
    note: {
      category: "data",
      contentShape: "delta",
      flow: true,
      settings: [{ name: "tone", type: "choice", choices: ["calm", "loud"], default: "calm" }],
    },
  },
  fenced: ["note"],
};
```

| Field | Description |
|---|---|
| `name` | Unique among the registered plugins |
| `blocks` | A block kind with its `category`, `contentShape`, `settings`, `childKinds`, `scaffold`, `edit` and `read`. `childKinds` is a list of kinds, `*` or `flow`. `scaffold` lists the parts made when the block is inserted. `flow: true` allows the kind wherever the base flow blocks are |
| `shared` | The settings every block of the plugin carries |
| `html` | The HTML form of each kind, which every drawing entry draws and the HTML format reads back |
| `fenced` | Kinds a text format writes as a fence named after the kind |
| `slash` | Slash menu entries |

## Settings

A plugin declares the settings of its blocks, and every part of the package reads them from there: the editor builds the block menu from them, the reader and the formats read the values, and a host reads them to build its own forms. A block of a kind has the settings its plugin declares for all its blocks in `shared`, then the settings of its kind in `settings`.

A setting is a `BlockSettingDef`.

| Field | Description |
|---|---|
| `name` | The key of the value |
| `type` | `text`, `number`, `boolean`, `choice`, `list`, `url` or `json` |
| `default` | The value a new block starts with |
| `label`, `description` | What a form shows |
| `choices` | The values of a `choice`, as strings or `{ value, label?, icon?, description? }` |
| `min`, `max`, `step` | The bounds of a `number` |
| `store` | Where the value lives: `options` by default, `attr` for styling kept in `block.attr`, `block` for a field the block itself has |
| `group` | `styling`, `render`, `behaviour` or `content` |
| `role` | `class` or `variables`, which a drawing sets on the element of the block |

The starting `options` of a new block are the `default` of each setting stored in `options`.

### Shared settings

`stylingSettings` is `classSetting` and `variablesSetting`: the css classes and the css custom properties of a block, stored in `block.attr`. Every plugin the package ships declares them in `shared`, so every block of a non standard kind is styled the same way. [Styling](/integration/styling) describes what a drawing does with them. `readonlyDisplaySetting` is declared by the kinds that read as a link, such as audio, video, pdf, file, bookmark, linkPreview, embed and pageBlock, and `readsAsLink(kind)` is true for them.

### Block specific settings

The settings of one kind are its own: `showTitle` and `placement` of a table of contents, `variant` of a callout, `target` and `mode` of a countdown. They are in `settings` of the kind.

### Reading the settings

| Call | Description |
|---|---|
| `blockSettings(kind)` | The shared settings, then the settings of the kind |
| `findSetting(kind, find)` | The first setting of the kind that `find` accepts |
| `kindsWithSetting(name)` | The kinds that declare a setting by name |
| `settingDefaults(settings)` | The starting options of a list of settings |

```ts
import { blockSettings } from "@nimling/marblocks";

blockSettings("countdown").map((setting) => setting.name);
```

## The layout plugin

`verticalSplit` draws its `splitPane` children side by side and `horizontalSplit` draws them above each other, both as a CSS grid. A pane holds any flow block, a split included, so splits nest. They read and write as the custom Markdown fences `verticalSplit`, `horizontalSplit` and `splitPane`, in the JSON and the YAML of the document, in the HTML form and in email. The slash menu offers Vertical split and Horizontal split, each put in with two panes.

```ts
await loadBlockPlugins([() => import("@nimling/marblocks/plugins/layout")]);
```
