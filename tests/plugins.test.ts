import { describe, expect, it, vi } from "vitest";
import containersPlugin from "@/plugins/containers";
import mediaPlugin from "@/plugins/media";
import dataPlugin from "@/plugins/data";
import inputsPlugin from "@/plugins/inputs";
import documentPlugin from "@/plugins/document";
import layoutPlugin from "@/plugins/layout";
import type { MarBlockPlugin } from "@/plugins/types";
import type { MarBlock } from "@/model/types";

/** A registry with nothing in it but the standard blocks, so a plugin's kinds are known only once it is loaded. */
const modules = async () => {
  vi.resetModules();
  const [plugins, schema, markdown, formats, draw, options, reader, editor, slash] = await Promise.all([
    import("@/plugins"),
    import("@/model/schema"),
    import("@/formats/plugins/markdown"),
    import("@/formats"),
    import("@/reader/draw"),
    import("@/interaction/blockOptions"),
    import("@/reader/engine"),
    import("@/engine/BlockEngine"),
    import("@/commands/slashCommands"),
  ]);
  formats.registerFormat(markdown.default);
  return { plugins, schema, markdown, draw, options, reader, editor, slash };
};

type Modules = Awaited<ReturnType<typeof modules>>;

interface Case {
  plugin: MarBlockPlugin;
  /** A kind the plugin draws, with its options, and a class its drawing carries. */
  draw?: { kind: string; options?: Record<string, unknown>; marker: string };
  /** Markdown that is a block of the kind only when the plugin is loaded. */
  markdown: { text: string; kind: string; written?: { kind: string; options?: Record<string, unknown>; contains: string } };
  /** A kind whose block menu has an entry only the plugin adds. */
  menu?: { kind: string; title: string };
  /** A slash command only the plugin adds. */
  slash: string;
}

const cases: Case[] = [
  {
    plugin: containersPlugin,
    draw: { kind: "callout", options: { variant: "warning" }, marker: "mar-callout" },
    markdown: { text: ":::tip\nRemember\n:::", kind: "callout", written: { kind: "callout", options: { variant: "tip" }, contains: ":::tip" } },
    menu: { kind: "callout", title: "Style" },
    slash: "Callout",
  },
  {
    plugin: mediaPlugin,
    draw: { kind: "video", options: { src: "https://example.test/a.mp4", readonlyDisplay: "block" }, marker: "mar-be-video" },
    markdown: { text: ':::video {"src":"https://example.test/a.mp4"}\n:::', kind: "video", written: { kind: "video", options: { src: "https://example.test/a.mp4" }, contains: ":::video" } },
    menu: { kind: "video", title: "Autoplay" },
    slash: "Video",
  },
  {
    plugin: dataPlugin,
    draw: { kind: "tableOfContents", marker: "mar-toc" },
    markdown: { text: ":::tableOfContents\n:::", kind: "tableOfContents", written: { kind: "tableOfContents", contains: ":::tableOfContents" } },
    menu: { kind: "tableOfContents", title: "Placement" },
    slash: "Table of contents",
  },
  {
    plugin: inputsPlugin,
    draw: { kind: "textInput", options: { label: "Name" }, marker: "mar-be-input" },
    markdown: { text: ':::textInput {"label":"Name"}\n:::', kind: "textInput", written: { kind: "textInput", options: { label: "Name" }, contains: ":::textInput" } },
    menu: { kind: "textInput", title: "Lines" },
    slash: "Text input",
  },
  {
    plugin: documentPlugin,
    draw: { kind: "break", marker: "mar-be-break" },
    markdown: { text: ':::template {"field":"order.lines"}\n:::', kind: "template", written: { kind: "template", options: { field: "order.lines" }, contains: ":::template" } },
    menu: { kind: "template", title: "Field" },
    slash: "Page break",
  },
  {
    plugin: layoutPlugin,
    markdown: { text: ":::verticalSplit\n:::", kind: "verticalSplit", written: { kind: "verticalSplit", contains: ":::verticalSplit" } },
    slash: "Vertical split",
  },
];

const load = async (plugin?: MarBlockPlugin): Promise<Modules> => {
  const loaded = await modules();
  if (plugin) loaded.plugins.registerBlockPlugin(plugin);
  return loaded;
};

const documentOf = (m: Modules, block: MarBlock) => m.schema.makeDocument([block.id], { [block.id]: block });

const kindsOf = (m: Modules, text: string): string[] => {
  const doc = m.markdown.marDocumentFromMarkdown(text);
  return doc.root.map((id) => doc.blocks[id]?.kind ?? "");
};

describe.each(cases)("the $plugin.name plugin", ({ plugin, draw, markdown, menu, slash }) => {
  if (draw) {
    it("draws its blocks only after it is loaded", async () => {
      const loaded = await load(plugin);
      const unloaded = await load();
      const block = loaded.schema.makeBlock(draw.kind, draw.options ?? {});
      const engine = loaded.reader.createReaderEngine(documentOf(loaded, block));
      const state = { active: 0, setActive: () => {}, hasView: () => false };
      const drawn = (m: Modules): string => JSON.stringify(m.draw.drawBlockNode(engine, block, state), (_, value) => (typeof value === "function" ? undefined : value));
      expect(drawn(loaded)).toContain(draw.marker);
      expect(drawn(unloaded)).not.toContain(draw.marker);
    });
  }

  it("reads and writes its kinds in Markdown only after it is loaded", async () => {
    const loaded = await load(plugin);
    const unloaded = await load();
    expect(kindsOf(loaded, markdown.text)).toContain(markdown.kind);
    expect(kindsOf(unloaded, markdown.text)).not.toContain(markdown.kind);
    if (markdown.written) {
      const block = loaded.schema.makeBlock(markdown.written.kind, markdown.written.options ?? {}, loaded.schema.contentShapeOf(markdown.written.kind) === "slot" ? [] : undefined);
      const doc = documentOf(loaded, block);
      expect(loaded.markdown.marDocumentToMarkdown(doc)).toContain(markdown.written.contains);
      expect(unloaded.markdown.marDocumentToMarkdown(doc)).not.toContain(markdown.written.contains);
    }
  });

  if (menu) {
    it("adds to the block menu only after it is loaded", async () => {
      const loaded = await load(plugin);
      const unloaded = await load();
      const block = loaded.schema.makeBlock(menu.kind);
      const engine = loaded.editor.createBlockEngine(documentOf(loaded, block));
      const titles = (m: Modules): string[] => m.options.getBlockOptions(engine, [block.id]).map((option) => option.title);
      expect(titles(loaded)).toContain(menu.title);
      expect(titles(unloaded)).not.toContain(menu.title);
    });
  }

  it("offers its slash commands only after it is loaded", async () => {
    const loaded = await load(plugin);
    const unloaded = await load();
    const titles = (m: Modules): string[] => m.slash.resolveSlashCommands(undefined).map((command) => command.title);
    expect(titles(loaded)).toContain(slash);
    expect(titles(unloaded)).not.toContain(slash);
  });
});
