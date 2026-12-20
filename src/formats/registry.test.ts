import { describe, expect, it } from "vitest";
import { createReaderEngine } from "../reader/engine";
import { createBlockEngine } from "../engine/BlockEngine";
import { formatNames, getFormat, hasFormat, loadFormats, registerFormat, requireFormat, type MarFormat } from "./index";
import { marDocumentFromContent, marDocumentToContent } from "../serialize/json";
import { makeDocument } from "../model/schema";

describe("the format registry", () => {
  it("reads and writes JSON with no format registered", () => {
    const doc = makeDocument();
    const text = marDocumentToContent(doc);
    expect(marDocumentFromContent(text)).toEqual(doc);
    expect(JSON.parse(createReaderEngine(text).getValue()).type).toBe("document");
    expect(JSON.parse(createBlockEngine(text).getContent("json")).type).toBe("document");
  });

  it("refuses a content type nothing registered, and says how to register it", () => {
    expect(hasFormat("toml")).toBe(false);
    expect(() => marDocumentFromContent("a = 1", "toml")).toThrow(/No "toml" format is registered.*loadFormats/);
    expect(() => createBlockEngine(makeDocument()).getContent("toml")).toThrow(/toml/);
  });

  it("registers a format given as an object or as a lazy import", async () => {
    const upper: MarFormat = { name: "upper", read: () => makeDocument(), write: () => "UP" };
    await loadFormats([upper, async () => ({ default: { name: "lazy", write: () => "LAZY" } })]);
    expect(formatNames()).toEqual(expect.arrayContaining(["upper", "lazy"]));
    expect(getFormat("upper")).toBe(upper);
    expect(createBlockEngine(makeDocument()).getContent("lazy")).toBe("LAZY");
    expect(requireFormat("upper", "write")(makeDocument())).toBe("UP");
    registerFormat({ name: "upper", write: () => "SECOND" });
    expect(marDocumentToContent(makeDocument(), "upper")).toBe("SECOND");
  });

  it("tells a format about every block plugin, before and after it registers", async () => {
    const seen: string[] = [];
    const { registerBlockPlugin } = await import("../plugins");
    registerBlockPlugin({ name: "first-probe", blocks: {} });
    registerFormat({ name: "probe", blockPlugin: (plugin) => seen.push(plugin.name) });
    registerBlockPlugin({ name: "second-probe", blocks: {} });
    expect(seen).toEqual(expect.arrayContaining(["first-probe", "second-probe"]));
  });
});
