import type { SlashCommandCtx, SlashKit } from "../../engine/config";
import type { MarBlockPlugin } from "../types";

const ARTICLE_STYLE_KEYS = ["design", "radius", "arrange", "teaser", "links"];

const monthAhead = (): string => {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return date.toISOString();
};

type Slash = NonNullable<MarBlockPlugin["slash"]>;

/** A new article takes the design of the nearest article above it. */
const articleStyleAbove = ({ engine, blockId }: SlashCommandCtx, { descendantIds }: SlashKit): Record<string, unknown> => {
  const doc = engine.doc.value;
  const order = doc.root.flatMap((id) => [id, ...descendantIds(doc, id)]);
  const nearest = order
    .slice(0, order.indexOf(blockId))
    .reverse()
    .map((id) => doc.blocks[id])
    .find((block) => block?.kind === "article");
  if (!nearest) return {};
  return Object.fromEntries(
    ARTICLE_STYLE_KEYS.filter((key) => key in nearest.options).map((key) => [key, nearest.options[key]]),
  );
};

export const dataSlash: Slash = [
  { title: "Table of contents", kind: "tableOfContents", icon: "list", description: "Document outline", keywords: ["toc", "outline"] },
  {
    title: "Legend",
    kind: "tableOfContents",
    options: { placement: "right" },
    icon: "sidebar",
    description: "Heading legend on the side of the page",
    keywords: ["legend", "toc", "outline", "side"],
  },
  {
    title: "Weather",
    kind: "weather",
    icon: "cloud-sun",
    description: "Forecast for a place from yr",
    keywords: ["weather", "forecast", "yr", "temperature", "rain"],
    requires: ["resolveWeather"],
  },
  {
    title: "Page",
    kind: "pageBlock",
    options: { label: "" },
    icon: "file",
    description: "Link or create a sub page",
    keywords: ["page", "subpage", "document", "child"],
    requires: ["createPageBlock"],
  },
  {
    title: "Article",
    kind: "article",
    options: articleStyleAbove,
    icon: "newspaper",
    description: "An article from the news",
    keywords: ["article", "news", "newsletter"],
    requires: ["searchArticles"],
  },
  {
    title: "Poll",
    kind: "poll",
    icon: "chart-bar",
    description: "Question with live vote results",
    keywords: ["poll", "vote", "question", "survey"],
    requires: ["createPoll"],
  },
  {
    title: "Countdown",
    kind: "countdown",
    options: () => ({ target: monthAhead() }),
    icon: "clock",
    description: "Ticking time left to a date",
    keywords: ["countdown", "timer", "date", "deadline"],
  },
];
