import { describe, expect, it } from "vitest";
import { createBlockEngine } from "../engine/BlockEngine";
import { makeBlock, makeDocument } from "../model/schema";
import { withChildIds } from "../model/tree";
import type { MarBlock, MarDocument } from "../model/types";
import { marBlockEditorDefaultCommands, resolveSlashCommands } from "./slashCommands";

const article = resolveSlashCommands(undefined).find((c) => c.title === "Article")!;

const styled = (extra: Record<string, unknown> = {}): MarBlock =>
  makeBlock("article", {
    design: "mosaic",
    radius: "field",
    arrange: "right",
    teaser: "short",
    links: "title",
    title: "Above",
    ...extra,
  });

const build = (root: MarBlock[], nested: MarBlock[] = []): MarDocument => {
  const blocks = Object.fromEntries([...root, ...nested].map((b) => [b.id, b]));
  return makeDocument(root.map((b) => b.id), blocks);
};

const runAt = (doc: MarDocument, blockId: string): MarBlock => {
  const engine = createBlockEngine(doc);
  const before = new Set(Object.keys(engine.doc.value.blocks));
  article.run({ engine, blockId });
  const added = Object.values(engine.doc.value.blocks).filter(
    (b) => !before.has(b.id) && b.kind === "article",
  );
  expect(added).toHaveLength(1);
  return added[0] as MarBlock;
};

const style = (block: MarBlock): Record<string, unknown> => ({
  design: block.options.design,
  radius: block.options.radius,
  arrange: block.options.arrange,
  teaser: block.options.teaser,
  links: block.options.links,
});

describe("Article slash command", () => {
  it("falls back to the defaults when no article sits above", () => {
    const text = makeBlock("paragraph");
    const empty = makeBlock("paragraph");
    const added = runAt(build([text, empty]), empty.id);
    expect(style(added)).toEqual({
      design: "uniform",
      radius: "default",
      arrange: "above",
      teaser: "long",
      links: "all",
    });
  });

  it("copies design, radius, arrange, teaser and links from the article above", () => {
    const above = styled();
    const empty = makeBlock("paragraph");
    const added = runAt(build([above, empty]), empty.id);
    expect(style(added)).toEqual({
      design: "mosaic",
      radius: "field",
      arrange: "right",
      teaser: "short",
      links: "title",
    });
  });

  it("copies only the style, never the content of the article above", () => {
    const above = styled({ articleId: "art-9", description: "Teaser", author: "Ada", url: "https://example.com/a" });
    const empty = makeBlock("paragraph");
    const added = runAt(build([above, empty]), empty.id);
    expect(added.options.title).toBe("");
    expect(added.options.articleId).toBeNull();
    expect(added.options.description).toBe("");
    expect(added.options.author).toBe("");
    expect(added.options.url).toBeNull();
  });

  it("takes the nearest article above when several sit above", () => {
    const far = styled({ title: "Far", design: "text", radius: "none" });
    const near = styled({ title: "Near", radius: "content", arrange: "left" });
    const empty = makeBlock("paragraph");
    const added = runAt(build([far, near, empty]), empty.id);
    expect(added.options.radius).toBe("content");
    expect(added.options.arrange).toBe("left");
    expect(added.options.design).toBe("mosaic");
  });

  it("ignores an article below the insertion point", () => {
    const empty = makeBlock("paragraph");
    const below = styled();
    const added = runAt(build([empty, below]), empty.id);
    expect(style(added).radius).toBe("default");
    expect(style(added).arrange).toBe("above");
  });

  it("finds an article nested in a layout above the insertion point", () => {
    const nested = styled({ radius: "none" });
    const callout = withChildIds(makeBlock("callout"), [nested.id]);
    const empty = makeBlock("paragraph");
    const added = runAt(build([callout, empty], [nested]), empty.id);
    expect(added.options.radius).toBe("none");
    expect(added.options.arrange).toBe("right");
  });

  it("takes an article nested above when the insertion point is nested after it", () => {
    const first = styled({ links: "more" });
    const empty = makeBlock("paragraph");
    const callout = withChildIds(makeBlock("callout"), [first.id, empty.id]);
    const added = runAt(build([callout], [first, empty]), empty.id);
    expect(added.options.links).toBe("more");
  });
});

describe("the slash menu from json", () => {
  it("keeps the defaults when nothing is given", () => {
    const titles = resolveSlashCommands(undefined).map((c) => c.title);
    expect(titles.slice(0, marBlockEditorDefaultCommands.length)).toEqual(marBlockEditorDefaultCommands.map((c) => c.title));
    expect(titles).toContain("Article");
  });

  it("offers the standard commands alone before a block plugin is loaded", () => {
    expect(marBlockEditorDefaultCommands.map((c) => c.title)).not.toContain("Article");
  });

  it("names defaults by title and drops unknown titles", () => {
    expect(resolveSlashCommands(["Text", "Table", "Nothing"]).map((c) => c.title)).toEqual(["Text", "Table"]);
  });

  it("includes, excludes and adds", () => {
    const titles = resolveSlashCommands({
      include: ["Text", "Heading 1", "Callout"],
      exclude: ["Heading 1"],
      add: [{ title: "Warning", kind: "callout", options: { variant: "warn" } }],
    }).map((c) => c.title);
    expect(titles).toEqual(["Text", "Callout", "Warning"]);
  });

  it("places the block a json entry names", () => {
    const paragraph = makeBlock("paragraph");
    const engine = createBlockEngine(build([paragraph]), {}, true);
    const [warning] = resolveSlashCommands([{ title: "Warning", kind: "callout", options: { variant: "warn" } }]);
    warning?.run({ engine, blockId: paragraph.id });
    const placed = Object.values(engine.doc.value.blocks).find((b) => b.kind === "callout");
    expect(placed?.options.variant).toBe("warn");
  });
});

describe("the bindings a slash command requires", () => {
  const required = (title: string): unknown =>
    resolveSlashCommands(undefined).find((c) => c.title === title)?.requires;

  it("names the binding on the default commands that cannot work without one", () => {
    expect(required("Poll")).toEqual(["createPoll"]);
    expect(required("Article")).toEqual(["searchArticles"]);
    expect(required("Page")).toEqual(["createPageBlock"]);
    expect(required("Weather")).toEqual(["resolveWeather"]);
    expect(required("Text")).toBeUndefined();
  });

  it("keeps the requirement when defaults are named by title", () => {
    expect(resolveSlashCommands(["Poll"])[0]?.requires).toEqual(["createPoll"]);
  });

  it("carries the requirement of a json entry over", () => {
    const [forecast, plain] = resolveSlashCommands([
      { title: "Forecast", kind: "weather", requires: ["resolveWeather"] },
      { title: "Note", kind: "callout" },
    ]);
    expect(forecast?.requires).toEqual(["resolveWeather"]);
    expect(plain?.requires).toBeUndefined();
  });
});
