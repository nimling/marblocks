import { pluginSlashCommands } from "../plugins";
import { categoryOf, getMediaOptions, isTextKind, makeBlock } from "../model/schema";
import { descendantIds } from "../model/tree";
import type { MarMediaKind } from "../types/media.types";
import type { SlashCommand, SlashCommandCtx, SlashCommandSpec, SlashEntry, SlashMenu } from "../engine/config";
import {
  columnsBlock,
  layoutBlock,
  placeBlock,
  tableBlock,
  turnInto,
  wrapInList,
} from "./index";
import type { EditMode } from "../model/types";
import type { BlockEngine } from "../engine/BlockEngine";

const placeLayout = (
  engine: BlockEngine,
  blockId: string,
  kind: string,
  edit?: EditMode,
): void => {
  const made = layoutBlock(kind);
  placeBlock(engine, blockId, edit ? { ...made.block, edit } : made.block, made.created);
};

const ARTICLE_STYLE_KEYS = ["design", "radius", "arrange", "teaser", "links"];

const articleStyleAbove = (
  engine: BlockEngine,
  blockId: string,
): Record<string, unknown> => {
  const doc = engine.doc.value;
  const order = doc.root.flatMap((id) => [id, ...descendantIds(doc, id)]);
  const nearest = order
    .slice(0, order.indexOf(blockId))
    .reverse()
    .map((id) => doc.blocks[id])
    .find((block) => block?.kind === "article");
  if (!nearest) return {};
  return Object.fromEntries(
    ARTICLE_STYLE_KEYS.filter((key) => key in nearest.options).map((key) => [
      key,
      nearest.options[key],
    ]),
  );
};

const monthAhead = (): string => {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return date.toISOString();
};

const placeMedia = async (
  engine: SlashCommandCtx["engine"],
  blockId: string,
  kind: MarMediaKind,
): Promise<void> => {
  const request = engine.config.requestMedia;
  const asset = request ? await request(kind) : undefined;
  if (asset === null) return;
  placeBlock(engine, blockId, makeBlock(kind, asset ? getMediaOptions(kind, asset) : {}));
};

export const marBlockEditorDefaultCommands: SlashCommand[] = [
  {
    title: "Text",
    icon: "text-height",
    description: "Plain paragraph",
    keywords: ["paragraph", "text"],
    run: ({ engine, blockId }) => turnInto(engine, blockId, "paragraph"),
  },
  {
    title: "Heading 1",
    icon: "heading-1",
    description: "Large section heading",
    keywords: ["h1", "title"],
    run: ({ engine, blockId }) => turnInto(engine, blockId, "heading", { level: 1 }),
  },
  {
    title: "Heading 2",
    icon: "heading-2",
    description: "Medium section heading",
    keywords: ["h2"],
    run: ({ engine, blockId }) => turnInto(engine, blockId, "heading", { level: 2 }),
  },
  {
    title: "Heading 3",
    icon: "heading-3",
    description: "Small section heading",
    keywords: ["h3"],
    run: ({ engine, blockId }) => turnInto(engine, blockId, "heading", { level: 3 }),
  },
  {
    title: "Heading 4",
    icon: "heading-4",
    description: "Subsection heading",
    keywords: ["h4"],
    run: ({ engine, blockId }) => turnInto(engine, blockId, "heading", { level: 4 }),
  },
  {
    title: "Bulleted list",
    icon: "list",
    description: "Simple bullet list",
    keywords: ["ul", "unordered", "bullet"],
    run: ({ engine, blockId }) => wrapInList(engine, blockId, "bulletList"),
  },
  {
    title: "Numbered list",
    icon: "list",
    description: "Ordered list",
    keywords: ["ol", "ordered", "number"],
    run: ({ engine, blockId }) => wrapInList(engine, blockId, "orderedList"),
  },
  {
    title: "Task list",
    icon: "check-square",
    description: "Checkbox list",
    keywords: ["todo", "checkbox", "task"],
    run: ({ engine, blockId }) => wrapInList(engine, blockId, "taskList"),
  },
  {
    title: "Quote",
    icon: "comment",
    description: "Block quote",
    keywords: ["blockquote"],
    run: ({ engine, blockId }) =>
      placeLayout(engine, blockId, "blockquote"),
  },
  {
    title: "Code block",
    icon: "code",
    description: "Code with syntax",
    keywords: ["code", "snippet"],
    run: ({ engine, blockId }) => turnInto(engine, blockId, "codeBlock"),
  },
  {
    title: "Mermaid diagram",
    icon: "sitemap",
    description: "Diagram from text",
    keywords: ["diagram", "mermaid", "flowchart"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("codeBlock", { language: "mermaid" })),
  },
  {
    title: "HTML",
    icon: "code",
    description: "Embed raw HTML",
    keywords: ["html", "markup", "embed"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("html", { source: true })),
  },
  {
    title: "Divider",
    icon: "minus",
    description: "Horizontal rule",
    keywords: ["hr", "rule", "separator"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("horizontalRule")),
  },
  {
    title: "Page break",
    icon: "printer",
    description: "Start a new page",
    keywords: ["break", "page", "print"],
    run: ({ engine, blockId }) => placeBlock(engine, blockId, makeBlock("break")),
  },
  {
    title: "Table",
    icon: "table",
    description: "3 by 3 table",
    keywords: ["grid", "table"],
    run: ({ engine, blockId }) => {
      const made = tableBlock();
      placeBlock(engine, blockId, made.block, made.created);
    },
  },
  {
    title: "Image",
    icon: "image",
    description: "Embed an image",
    keywords: ["picture", "photo"],
    run: ({ engine, blockId }) => placeMedia(engine, blockId, "image"),
  },
  {
    title: "Toggle",
    icon: "chevron-right",
    description: "Collapsible block",
    keywords: ["collapse", "accordion"],
    run: ({ engine, blockId }) =>
      placeLayout(engine, blockId, "toggle"),
  },
  {
    title: "Callout",
    icon: "info",
    description: "Highlighted note",
    keywords: ["note", "info", "warning"],
    run: ({ engine, blockId }) =>
      placeLayout(engine, blockId, "callout"),
  },
  {
    title: "Section",
    icon: "heading-1",
    description: "Titled section with a body",
    keywords: ["section", "template", "heading", "part"],
    run: ({ engine, blockId }) =>
      placeLayout(engine, blockId, "section", "open"),
  },
  {
    title: "Template field",
    icon: "code",
    description: "Reference to a field of the data",
    keywords: ["template", "field", "placeholder", "variable"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("template")),
  },
  {
    title: "Template repeat",
    icon: "repeat",
    description: "Blocks repeated once per element of a field",
    keywords: ["template", "repeat", "range", "list"],
    run: ({ engine, blockId }) => placeLayout(engine, blockId, "template"),
  },
  {
    title: "Table of contents",
    icon: "list",
    description: "Document outline",
    keywords: ["toc", "outline"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("tableOfContents")),
  },
  {
    title: "Legend",
    icon: "sidebar",
    description: "Heading legend on the side of the page",
    keywords: ["legend", "toc", "outline", "side"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("tableOfContents", { placement: "right" })),
  },
  {
    title: "Columns",
    icon: "sidebar",
    description: "Side by side columns",
    keywords: ["column", "grid"],
    run: ({ engine, blockId }) => {
      const made = columnsBlock();
      placeBlock(engine, blockId, made.block, made.created);
    },
  },
  {
    title: "Video",
    icon: "video",
    description: "Embed a video",
    keywords: ["video", "movie"],
    run: ({ engine, blockId }) => placeMedia(engine, blockId, "video"),
  },
  {
    title: "Audio",
    icon: "music",
    description: "Embed audio",
    keywords: ["audio", "sound"],
    run: ({ engine, blockId }) => placeMedia(engine, blockId, "audio"),
  },
  {
    title: "PDF",
    icon: "file-pdf",
    description: "Embed a PDF",
    keywords: ["pdf", "document"],
    run: ({ engine, blockId }) => placeMedia(engine, blockId, "pdf"),
  },
  {
    title: "Bookmark",
    icon: "bookmark",
    description: "Link preview card",
    keywords: ["link", "bookmark"],
    run: ({ engine, blockId }) => placeBlock(engine, blockId, makeBlock("bookmark")),
  },
  {
    title: "Embed",
    icon: "code",
    description: "Embed an iframe",
    keywords: ["iframe", "embed"],
    run: ({ engine, blockId }) => placeBlock(engine, blockId, makeBlock("embed")),
  },
  {
    title: "Meeting notes",
    icon: "mic",
    description: "Record and transcribe",
    keywords: ["record", "audio", "transcribe"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("meetingNotes")),
  },
  {
    title: "Map",
    icon: "map-pin",
    description: "Embed a location map",
    keywords: ["map", "location", "place", "address"],
    run: ({ engine, blockId }) => placeBlock(engine, blockId, makeBlock("map")),
  },
  {
    title: "Weather",
    icon: "cloud-sun",
    description: "Forecast for a place from yr",
    keywords: ["weather", "forecast", "yr", "temperature", "rain"],
    requires: ["resolveWeather"],
    run: ({ engine, blockId }) => placeBlock(engine, blockId, makeBlock("weather")),
  },
  {
    title: "Page",
    icon: "file",
    description: "Link or create a sub page",
    keywords: ["page", "subpage", "document", "child"],
    requires: ["createPageBlock"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("pageBlock", { label: "" })),
  },
  {
    title: "Article",
    icon: "newspaper",
    description: "An article from the news",
    keywords: ["article", "news", "newsletter"],
    requires: ["searchArticles"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("article", articleStyleAbove(engine, blockId))),
  },
  {
    title: "Text input",
    icon: "file-text",
    description: "Free text survey question",
    keywords: ["input", "question", "survey", "text", "answer"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("textInput")),
  },
  {
    title: "Choice input",
    icon: "list-check",
    description: "Option survey question",
    keywords: ["input", "question", "survey", "choice", "select", "option"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("choiceInput")),
  },
  {
    title: "Rating input",
    icon: "star",
    description: "Star scale survey question",
    keywords: ["input", "question", "survey", "rating", "scale", "stars"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("ratingInput")),
  },
  {
    title: "Poll",
    icon: "chart-bar",
    description: "Question with live vote results",
    keywords: ["poll", "vote", "question", "survey"],
    requires: ["createPoll"],
    run: ({ engine, blockId }) => placeBlock(engine, blockId, makeBlock("poll")),
  },
  {
    title: "Countdown",
    icon: "clock",
    description: "Ticking time left to a date",
    keywords: ["countdown", "timer", "date", "deadline"],
    run: ({ engine, blockId }) =>
      placeBlock(
        engine,
        blockId,
        makeBlock("countdown", { target: monthAhead() }),
      ),
  },
  {
    title: "Image grid",
    icon: "images",
    description: "Gallery of images in a grid",
    keywords: ["image", "grid", "gallery", "photos"],
    run: ({ engine, blockId }) =>
      placeBlock(engine, blockId, makeBlock("imageGrid")),
  },
];

const defaultGroupDefs: { label: string; titles: string[] }[] = [
  {
    label: "Text",
    titles: ["Text", "Heading 1", "Heading 2", "Heading 3", "Quote", "Callout"],
  },
  {
    label: "Lists",
    titles: ["Bulleted list", "Numbered list", "Task list", "Toggle"],
  },
  { label: "Media", titles: ["Image", "Image grid", "Video", "Audio", "PDF"] },
  { label: "Embeds", titles: ["Bookmark", "Embed", "Meeting notes", "Page", "Article"] },
  {
    label: "Inputs",
    titles: ["Text input", "Choice input", "Rating input", "Poll"],
  },
  {
    label: "Advanced",
    titles: [
      "Section",
      "Table",
      "Code block",
      "Mermaid diagram",
      "Divider",
      "Page break",
      "Table of contents",
      "Columns",
      "Countdown",
    ],
  },
];

const placedTitles = new Set(defaultGroupDefs.flatMap((g) => g.titles));

export const marBlockEditorDefaultGroups: {
  label: string;
  commands: string[];
}[] = [
  ...defaultGroupDefs.map((g) => ({ label: g.label, commands: [...g.titles] })),
  {
    label: "More",
    commands: marBlockEditorDefaultCommands
      .filter((c) => !placedTitles.has(c.title))
      .map((c) => c.title),
  },
].filter((g) => g.commands.length > 0);

const LIST_KINDS = new Set(["bulletList", "orderedList", "taskList"]);

const commandFrom = (spec: SlashCommandSpec): SlashCommand => ({
  title: spec.title,
  icon: spec.icon ?? "",
  description: spec.description,
  keywords: spec.keywords,
  requires: spec.requires,
  run: ({ engine, blockId }) => {
    const { kind, options = {} } = spec;
    if (LIST_KINDS.has(kind)) return wrapInList(engine, blockId, kind as "bulletList" | "orderedList" | "taskList");
    if (isTextKind(kind)) return turnInto(engine, blockId, kind, options);
    if (kind === "table") {
      const made = tableBlock();
      return placeBlock(engine, blockId, made.block, made.created);
    }
    if (categoryOf(kind) === "layout") {
      const made = layoutBlock(kind);
      return placeBlock(engine, blockId, { ...made.block, options: { ...made.block.options, ...options } }, made.created);
    }
    placeBlock(engine, blockId, makeBlock(kind, options));
  },
});

const entryCommand = (entry: SlashEntry): SlashCommand | undefined => {
  if (typeof entry === "string") {
    return (
      marBlockEditorDefaultCommands.find((c) => c.title === entry) ??
      pluginSlashCommands().filter((spec) => spec.title === entry).map(commandFrom)[0]
    );
  }
  return "run" in entry ? entry : commandFrom(entry);
};

export const resolveSlashCommands = (menu: SlashMenu | undefined): SlashCommand[] => {
  if (!menu) {
    const added = pluginSlashCommands();
    return added.length ? [...marBlockEditorDefaultCommands, ...added.map(commandFrom)] : marBlockEditorDefaultCommands;
  }
  if (Array.isArray(menu)) return menu.map(entryCommand).filter((c): c is SlashCommand => c !== undefined);
  const { include, exclude = [], add = [] } = menu;
  const base = include
    ? include.map((title) => entryCommand(title)).filter((c): c is SlashCommand => c !== undefined)
    : marBlockEditorDefaultCommands;
  return [...base.filter((c) => !exclude.includes(c.title)), ...resolveSlashCommands(add)];
};
