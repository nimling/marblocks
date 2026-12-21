// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { mountBlockReader } from "@/element";
import { makeBlock, makeDocument } from "@/model/schema";
import { textOp } from "@/model/delta";
import type { BlockId, Delta, MarBlock, MarDocument } from "@/model/types";
import { marDocumentToHtml } from "@/formats/htmlSerialize";

/**
 * Documents written before the caption, attribution, note, alt and framing settings, and before the kind names lost
 * the word Block. Each draws, and is written to HTML, exactly as it did: the snapshots were taken before those changes.
 */
const at = (id: string, kind: string, options: Record<string, unknown> = {}, content?: Delta | BlockId[]): MarBlock => ({
  ...makeBlock(kind, options, content),
  id,
});

const SOURCE = "https://example.test/a.png";

/** The fixture document. `withAlt` adds an alt text to a picture, which the HTML form of a picture writes from this change on. */
const fixture = (withAlt: boolean): MarDocument => {
  const blocks: MarBlock[] = [
    at("t1", "titleBlock", {}, [textOp("Release notes")]),
    at("p1", "paragraph", { align: "center" }, [textOp("Hello "), textOp("world", { bold: true })]),
    at("h1", "heading", { level: 2 }, [textOp("Setup")]),
    at("c1", "codeBlock", { language: "ts", title: "example.ts", lineNumbers: false }, [textOp("const a = 1")]),
    at("i1", "image", { src: SOURCE, align: "left", height: 200, ...(withAlt ? { alt: "A chart" } : {}) }),
    at("i2", "image", { src: SOURCE, size: "medium", aspect: "16:9", frame: { x: 0, y: 0, width: 0.5, height: 0.5 }, objectFit: "contain" }),
    at("v1", "video", { src: "https://example.test/a.mp4", name: "Demo", poster: "https://example.test/poster.jpg" }),
    at("g1", "imageGrid", { images: [SOURCE], columns: 2, rows: 1, showTitle: true }),
    at("q1", "paragraph", {}, [textOp("Callout text")]),
    at("k1", "callout", { variant: "tip", title: "Heads up", icon: "star" }, ["q1"]),
    at("q2", "paragraph", {}, [textOp("Quoted")]),
    at("b1", "blockquote", { variant: "primary" }, ["q2"]),
    at("q3", "paragraph", {}, [textOp("Fast")]),
    at("f1", "feature", { title: "Fast", icon: "bolt" }, ["q3"]),
    at("fs1", "features", { columns: 2 }, ["f1"]),
    at("pg1", "pageBlock", { label: "Roadmap", icon: "file", assetId: "a1" }),
    at("c2", "codeBlock", { language: "bash", title: "install" }, [textOp("pnpm add x")]),
    at("cg1", "codeGroup", {}, ["c2"]),
    at("m1", "map", { lat: 59.9, lng: 10.7, zoom: 13, label: "Office", variant: "card" }),
    at("bm1", "bookmark", { url: "https://example.test/page", display: "card" }),
    at("q4", "paragraph", {}, [textOp("More")]),
    at("tg1", "toggle", { summary: "More", open: false }, ["q4"]),
    at("hr1", "horizontalRule", {}),
  ];
  const root = ["t1", "p1", "h1", "c1", "i1", "i2", "v1", "g1", "k1", "b1", "fs1", "pg1", "cg1", "m1", "bm1", "tg1", "hr1"];
  return makeDocument(
    root,
    Object.fromEntries(blocks.map((block) => [block.id, block])),
  );
};

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe("a document from before these settings", () => {
  it("draws the same HTML in the reader", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const reader = mountBlockReader(host, { value: fixture(true) });
    for (let i = 0; i < 100 && !host.querySelector(".mar-block-reader"); i += 1) await settle();
    expect(host.querySelector(".mar-callout")).not.toBeNull();
    expect(host.innerHTML.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "generated")).toMatchSnapshot();
    reader.destroy();
  });

  it("is written to the same HTML form", () => {
    expect(marDocumentToHtml(fixture(false))).toMatchSnapshot();
  });
});
