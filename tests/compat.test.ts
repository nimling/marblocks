// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import mediaPlugin from "@/plugins/media";
import containersPlugin from "@/plugins/containers";
import dataPlugin from "@/plugins/data";
import { registerBlockPlugin } from "@/plugins";
import { registerFormat } from "@/formats";
import markdownFormat from "@/formats/plugins/markdown";
import { marDocumentFromMarkdown } from "@/formats/markdown";
import { marDocumentFromJson } from "@/serialize/json";
import { marDocumentFromHtml } from "@/formats/htmlParse";
import { marDocumentToHtml } from "@/formats/htmlSerialize";
import { canonicalKind, makeBlock, makeDocument, schema } from "@/model/schema";
import { textOp } from "@/model/delta";
import { mountBlockReader } from "@/element/reader";
import { hasBlockView, registerBlockView } from "@/element/registry";
import type { MarBlock, MarDocument } from "@/model/types";

beforeAll(() => {
  registerBlockPlugin(mediaPlugin);
  registerBlockPlugin(containersPlugin);
  registerBlockPlugin(dataPlugin);
  registerFormat(markdownFormat);
});

const docOf = (...blocks: MarBlock[]): MarDocument =>
  makeDocument(
    blocks.map((block) => block.id),
    Object.fromEntries(blocks.map((block) => [block.id, block])),
  );

const kinds = (doc: MarDocument): string[] => doc.root.map((id) => doc.blocks[id]?.kind ?? "");

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const drawn = async (doc: MarDocument): Promise<HTMLElement> => {
  const host = document.body.appendChild(document.createElement("div"));
  mountBlockReader(host, { value: doc });
  for (let i = 0; i < 100 && !host.querySelector(".mar-block-reader"); i += 1) await settle();
  return host;
};

describe("a kind named before the word Block was dropped", () => {
  it("reads as its current kind from a stored document", () => {
    const stored = JSON.stringify({
      root: ["a", "b", "c", "d"],
      blocks: {
        a: { id: "a", type: "data", kind: "codeBlock", content: [{ insert: "x" }], options: { language: "ts" } },
        b: { id: "b", type: "data", kind: "titleBlock", content: [{ insert: "T" }], options: {} },
        c: { id: "c", type: "data", kind: "pageBlock", content: [], options: { label: "Roadmap" } },
        d: { id: "d", type: "data", kind: "linkPreview", content: [], options: { url: "https://example.test" } },
      },
    });
    expect(kinds(marDocumentFromJson(stored))).toEqual(["code", "title", "page", "bookmark"]);
  });

  it("is made, looked up and given a view under either name", () => {
    expect(makeBlock("codeBlock", { language: "ts" }).kind).toBe("code");
    expect(schema.codeBlock).toBe(schema.code);
    expect(schema.pageBlock).toBe(schema.page);
    expect(Object.keys(schema)).not.toContain("codeBlock");
    expect(canonicalKind("paragraph")).toBe("paragraph");
    registerBlockView({ type: "pageBlock", draw: () => document.createElement("div") } as never);
    expect(hasBlockView("page")).toBe(true);
    expect(hasBlockView("pageBlock")).toBe(true);
  });

  it("reads from a Markdown fence and from HTML written before", () => {
    const md = marDocumentFromMarkdown(':::pageBlock {"label":"Roadmap","assetId":"a1"}\n:::\n\n:::linkPreview {"url":"https://example.test"}\n:::');
    expect(kinds(md)).toEqual(["page", "bookmark"]);
    const html = marDocumentFromHtml('<div data-type="link-preview" data-url="https://example.test"></div><div data-type="page-block" data-label="Roadmap"></div>');
    expect(kinds(html)).toEqual(["bookmark", "page"]);
  });

  it("writes the HTML data types a reader from before knows", () => {
    const html = marDocumentToHtml(
      docOf(makeBlock("page", { label: "Roadmap" }), makeBlock("code", { language: "ts" }, [textOp("x")]), makeBlock("title", {}, [textOp("T")])),
    );
    expect(html).toContain('data-type="page-block"');
    expect(html).toContain("<pre");
    expect(html).toContain('data-type="title"');
  });
});

describe("the settings added to existing kinds", () => {
  it("draws a caption under an image, a video and an image grid, and nothing without one", async () => {
    const host = await drawn(
      docOf(
        makeBlock("image", { src: "https://example.test/a.png", caption: "A chart" }),
        makeBlock("video", { src: "https://example.test/a.mp4", caption: "Demo", duration: 75, readonlyDisplay: "block" }),
        makeBlock("imageGrid", { images: [{ src: "https://example.test/a.png" }], caption: "Team" }),
        makeBlock("image", { src: "https://example.test/b.png" }),
      ),
    );
    const captions = [...host.querySelectorAll(".mar-be-caption")].map((node) => node.textContent);
    expect(captions).toEqual(["A chart", "Demo · 1:15", "Team"]);
  });

  it("draws the title, description and button of a bookmark before what the link resolves to", async () => {
    const host = await drawn(
      docOf(
        makeBlock("bookmark", { url: "https://example.test/join", title: "Join us", description: "Open roles", label: "Apply", readonlyDisplay: "block" }),
        makeBlock("bookmark", { url: "https://example.test/plain", display: "card", readonlyDisplay: "block" }),
      ),
    );
    const cards = [...host.querySelectorAll(".mar-be-card")];
    expect(cards[0]?.querySelector(".mar-be-card-title")?.textContent).toBe("Join us");
    expect(cards[0]?.querySelector(".mar-be-card-description")?.textContent).toBe("Open roles");
    expect(cards[0]?.querySelector(".mar-be-card-action")?.textContent).toBe("Apply");
    expect(cards[0]?.classList.contains("mar-be-card-inline")).toBe(false);
    expect(cards[1]?.querySelector(".mar-be-card-title")?.textContent).toBe("example.test");
    expect(cards[1]?.querySelector(".mar-be-card-action")).toBeNull();
  });

  it("carries the attribution of a quote, the note of a feature and the title of a callout through HTML", () => {
    const quote = makeBlock("blockquote", { author: "Ada", role: "Engineer" }, []);
    const feature = makeBlock("feature", { title: "99%", note: "Last year" }, []);
    const features = makeBlock("features", {}, [feature.id]);
    const callout = makeBlock("callout", { variant: "tip", title: "Heads up" }, []);
    const doc = makeDocument([quote.id, features.id, callout.id], {
      [quote.id]: quote,
      [feature.id]: feature,
      [features.id]: features,
      [callout.id]: callout,
    });
    const back = marDocumentFromHtml(marDocumentToHtml(doc));
    const byKind = (kind: string): MarBlock | undefined => Object.values(back.blocks).find((block) => block.kind === kind);
    expect(byKind("blockquote")?.options).toMatchObject({ author: "Ada", role: "Engineer" });
    expect(byKind("feature")?.options).toMatchObject({ title: "99%", note: "Last year" });
    expect(byKind("callout")?.options).toMatchObject({ title: "Heads up" });
  });
});

describe("the metrics and facts blocks", () => {
  const metrics = (): MarBlock =>
    makeBlock("metrics", { items: [{ value: "98%", label: "Uptime", note: "Last year" }, { value: "12", label: "Teams" }] });
  const facts = (): MarBlock => makeBlock("facts", { title: "Model card", items: [{ label: "Founded", value: "2019" }, { label: "Office", value: "Oslo" }] });

  it("draw their figures and their labelled values", async () => {
    const host = await drawn(docOf(metrics(), facts()));
    expect([...host.querySelectorAll(".mar-be-metric-value")].map((node) => node.textContent)).toEqual(["98%", "12"]);
    expect([...host.querySelectorAll(".mar-be-metric-note")].map((node) => node.textContent)).toEqual(["Last year"]);
    expect(host.querySelector(".mar-be-metrics")?.getAttribute("style")).toContain("--mar-metrics-columns:2");
    expect(host.querySelector(".mar-be-facts-title")?.textContent).toBe("Model card");
    expect([...host.querySelectorAll("dl.mar-be-facts-list dt")].map((node) => node.textContent)).toEqual(["Founded", "Office"]);
    expect([...host.querySelectorAll("dl.mar-be-facts-list dd")].map((node) => node.textContent)).toEqual(["2019", "Oslo"]);
  });

  it("come back the same from HTML and from Markdown", async () => {
    const { marDocumentToMarkdown } = await import("@/formats/markdown");
    const doc = docOf(metrics(), facts());
    const options = (back: MarDocument): unknown[] => back.root.map((id) => [back.blocks[id]?.kind, back.blocks[id]?.options]);
    const want = options(doc);
    const kept = (list: unknown[]): unknown => JSON.parse(JSON.stringify(list, (_key, value) => (value === null || value === "" ? undefined : value)));
    expect(kept(options(marDocumentFromHtml(marDocumentToHtml(doc))))).toEqual(kept(want));
    expect(options(marDocumentFromMarkdown(marDocumentToMarkdown(doc, { frontmatter: false })))).toEqual(want);
  });
});

describe("a figure with a series and a comparison", () => {
  const figures = (chart?: string): MarBlock =>
    makeBlock("metrics", {
      ...(chart ? { chart } : {}),
      items: [
        { value: "120", label: "Signups", previous: 100, series: [80, 95, 100, 120] },
        { value: "3.2s", label: "Load time", change: -8 },
        { value: "12", label: "Teams" },
      ],
    });

  it("draws the change against the value before, worked out or named", async () => {
    const host = await drawn(docOf(figures()));
    const changes = [...host.querySelectorAll(".mar-be-metric-change")];
    expect(changes.map((node) => node.textContent)).toEqual(["▲ 20% from 100", "▼ 8%"]);
    expect(changes[0]?.classList.contains("mar-be-metric-change-up")).toBe(true);
    expect(changes[1]?.classList.contains("mar-be-metric-change-down")).toBe(true);
  });

  it("draws the series as a line, an area or bars, and not at all when told so", async () => {
    const line = await drawn(docOf(figures()));
    expect(line.querySelectorAll(".mar-be-metric-chart-line .mar-be-metric-shape").length).toBe(1);
    const area = await drawn(docOf(figures("area")));
    expect(area.querySelector(".mar-be-metric-chart-area .mar-be-metric-shape")?.getAttribute("style")).toContain("clip-path:polygon(");
    const bars = await drawn(docOf(figures("bars")));
    expect(bars.querySelectorAll(".mar-be-metric-bar").length).toBe(4);
    const none = await drawn(docOf(figures("none")));
    expect(none.querySelector(".mar-be-metric-chart")).toBeNull();
  });
});
