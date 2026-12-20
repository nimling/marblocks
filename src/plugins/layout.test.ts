// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import { accepts, schema } from "../model/schema";
import type { MarBlock, MarDocument } from "../model/types";
import { marDocumentFromHtml } from "../serialize/htmlParse";
import { marDocumentToHtml } from "../serialize/htmlSerialize";
import { marDocumentToEmailHtml } from "../serialize/emailSerialize";
import { marDocumentFromJson, marDocumentToJson } from "../serialize/json";
import { marDocumentFromMarkdown, marDocumentToMarkdown } from "../serialize/markdown";
import { marDocumentFromYaml, marDocumentToYaml } from "../serialize/yaml";
import { hasBlockPlugin, loadBlockPlugins } from "./index";
import { layoutBlock } from "../commands";
import { resolveSlashCommands } from "../commands/slashCommands";

const SOURCE = `::::::verticalSplit
:::splitPane
Left side
:::
:::::splitPane
::::horizontalSplit
:::splitPane
Top
:::
:::splitPane
Bottom
:::
::::
:::::
::::::`;

const kinds = (doc: MarDocument): string[] => Object.values(doc.blocks).map((block: MarBlock) => block.kind);

describe("the layout plugin", () => {
  it("is unknown until it is loaded, then loads lazily", async () => {
    expect(schema.verticalSplit).toBeUndefined();
    expect(marDocumentFromMarkdown(SOURCE).root.length).toBeGreaterThan(0);
    await loadBlockPlugins([() => import("./layout")]);
    expect(hasBlockPlugin("layout")).toBe(true);
    expect(schema.verticalSplit?.category).toBe("layout");
  });

  describe("once loaded", () => {
    beforeAll(() => loadBlockPlugins([() => import("./layout")]));

    it("reads nested splits from the custom Markdown form and writes it back", () => {
      const doc = marDocumentFromMarkdown(SOURCE);
      expect(doc.root.map((id) => doc.blocks[id]?.kind)).toEqual(["verticalSplit"]);
      expect(kinds(doc).filter((kind) => kind === "splitPane").length).toBe(4);
      expect(kinds(doc)).toContain("horizontalSplit");
      const md = marDocumentToMarkdown(doc);
      const back = marDocumentFromMarkdown(md);
      expect(kinds(back)).toEqual(kinds(doc));
      expect(marDocumentToMarkdown(back)).toBe(md);
      expect(back.root.map((id) => back.blocks[id]?.kind)).toEqual(["verticalSplit"]);
    });

    it("lets a split sit anywhere flow blocks do and nest in a pane", () => {
      expect(accepts(null, "verticalSplit")).toBe(true);
      expect(accepts("callout", "horizontalSplit")).toBe(true);
      expect(accepts("splitPane", "verticalSplit")).toBe(true);
      expect(accepts("verticalSplit", "paragraph")).toBe(false);
    });

    it("round trips through JSON, YAML and HTML", () => {
      const doc = marDocumentFromMarkdown(SOURCE);
      const plain = JSON.parse(JSON.stringify(doc));
      expect(marDocumentFromJson(marDocumentToJson(doc))).toEqual(plain);
      expect(marDocumentFromYaml(marDocumentToYaml(doc))).toEqual(plain);
      const html = marDocumentToHtml(doc);
      expect(html).toContain('data-type="vertical-split"');
      expect(html).toContain('data-type="split-pane"');
      expect(kinds(marDocumentFromHtml(html)).filter((kind) => kind === "splitPane").length).toBe(4);
    });

    it("writes email tables, across for a vertical split and down for a horizontal one", () => {
      const email = marDocumentToEmailHtml(marDocumentFromMarkdown(SOURCE));
      expect(email).toContain("Left side");
      expect(email).toContain('width="50%"');
    });

    it("is put in with two panes and offered in the slash menu", () => {
      const made = layoutBlock("verticalSplit");
      expect(made.block.kind).toBe("verticalSplit");
      expect(made.created.filter((block) => block.kind === "splitPane").length).toBe(2);
      expect(resolveSlashCommands(undefined).map((command) => command.title)).toContain("Vertical split");
    });
  });
});
