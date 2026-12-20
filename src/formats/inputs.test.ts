// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { makeBlock, makeDocument } from "../model/schema";
import type { MarBlock, MarDocument } from "../model/types";
import { marDocumentToHtml } from "./htmlSerialize";
import { marDocumentFromHtml } from "./htmlParse";
import { marDocumentFromMarkdown, marDocumentToMarkdown } from "./markdown";

const docOf = (block: MarBlock): MarDocument =>
  makeDocument([block.id], { [block.id]: block });

const firstBlock = (doc: MarDocument): MarBlock => {
  const id = doc.root[0] as string;
  return doc.blocks[id] as MarBlock;
};

describe("input block defaults", () => {
  it("gives every input kind an empty script", () => {
    for (const kind of ["textInput", "choiceInput", "ratingInput"]) {
      expect(makeBlock(kind).options.script).toBe("");
    }
  });

  it("gives the choice input an empty target", () => {
    expect(makeBlock("choiceInput").options.target).toBe("");
    expect(makeBlock("textInput").options.target).toBeUndefined();
  });
});

describe("input block script", () => {
  for (const kind of ["textInput", "choiceInput", "ratingInput"]) {
    it(`keeps the ${kind} script through html`, () => {
      const html = marDocumentToHtml(docOf(makeBlock(kind, { key: "total", script: "quality + delivery" })));
      expect(html).toContain('data-script="quality + delivery"');
      expect(firstBlock(marDocumentFromHtml(html)).options.script).toBe("quality + delivery");
    });

    it(`writes no data-script for an empty ${kind} script`, () => {
      const html = marDocumentToHtml(docOf(makeBlock(kind, { key: "total" })));
      expect(html).not.toContain("data-script");
      expect(firstBlock(marDocumentFromHtml(html)).options.script).toBe("");
    });

    it(`keeps the ${kind} script through markdown`, () => {
      const md = marDocumentToMarkdown(docOf(makeBlock(kind, { key: "total", script: "{{ add .a .b }}" })));
      expect(firstBlock(marDocumentFromMarkdown(md)).options.script).toBe("{{ add .a .b }}");
    });
  }
});

describe("choice input target", () => {
  it("keeps the target through html", () => {
    const html = marDocumentToHtml(docOf(makeBlock("choiceInput", { key: "assessed", target: "employee" })));
    expect(html).toContain('data-target="employee"');
    expect(firstBlock(marDocumentFromHtml(html)).options.target).toBe("employee");
  });

  it("writes no data-target for an empty target", () => {
    const html = marDocumentToHtml(docOf(makeBlock("choiceInput", { key: "assessed" })));
    expect(html).not.toContain("data-target");
    expect(firstBlock(marDocumentFromHtml(html)).options.target).toBe("");
  });

  it("keeps the target through markdown", () => {
    const md = marDocumentToMarkdown(docOf(makeBlock("choiceInput", { key: "assessed", target: "employee" })));
    expect(firstBlock(marDocumentFromMarkdown(md)).options.target).toBe("employee");
  });
});
