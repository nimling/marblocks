// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import mediaPlugin from "@/plugins/media";
import containersPlugin from "@/plugins/containers";
import { blockSettings, registerBlockPlugin } from "@/plugins";
import { registerFormat } from "@/formats";
import markdownFormat from "@/formats/plugins/markdown";
import yamlFormat from "@/formats/plugins/yaml";
import { marDocumentFromMarkdown, marDocumentToMarkdown } from "@/formats/markdown";
import { marDocumentFromYaml, marDocumentToYaml } from "@/formats/yaml";
import { marDocumentFromHtml } from "@/formats/htmlParse";
import { marDocumentToHtml } from "@/formats/htmlSerialize";
import { marDocumentToEmailHtml } from "@/formats/emailSerialize";
import { marDocumentFromJson, marDocumentToJson } from "@/serialize/json";
import { makeBlock, makeDocument } from "@/model/schema";
import type { BlockId, MarBlock, MarDocument } from "@/model/types";
import { createReaderEngine } from "@/reader/engine";
import { drawBlockNode } from "@/reader/draw";
import { createBlockEngine } from "@/engine/BlockEngine";
import { getBlockOptions } from "@/interaction/blockOptions";
import { mediaFrame } from "@/render/mediaFrame";

const PICTURE = "https://example.test/a.png";
const VIDEO = "https://example.test/a.mp4";

beforeAll(() => {
  registerBlockPlugin(mediaPlugin);
  registerBlockPlugin(containersPlugin);
  registerFormat(markdownFormat);
  registerFormat(yamlFormat);
});

const docOf = (block: MarBlock): MarDocument => makeDocument([block.id], { [block.id]: block });

const firstOf = (doc: MarDocument): MarBlock => doc.blocks[doc.root[0] as BlockId] as MarBlock;

/** The drawing of one block, as the reader draws it, with the functions left out so it can be searched. */
const drawn = (block: MarBlock): string => {
  const engine = createReaderEngine(docOf(block));
  const state = { active: 0, setActive: () => {}, hasView: () => false };
  return JSON.stringify(drawBlockNode(engine, block, state), (_, value) => (typeof value === "function" ? undefined : value));
};

/** The block after it is written to a format and read back. */
const through = {
  json: (block: MarBlock): MarBlock => firstOf(marDocumentFromJson(marDocumentToJson(docOf(block)))),
  yaml: (block: MarBlock): MarBlock => firstOf(marDocumentFromYaml(marDocumentToYaml(docOf(block)))),
  markdown: (block: MarBlock): MarBlock => firstOf(marDocumentFromMarkdown(marDocumentToMarkdown(docOf(block), { frontmatter: false }))),
  html: (block: MarBlock): MarBlock => firstOf(marDocumentFromHtml(marDocumentToHtml(docOf(block)))),
};

/** The editor options of one block, as the block menu lists them. */
const menuOf = (block: MarBlock) => {
  const engine = createBlockEngine(docOf(block));
  return { engine, options: getBlockOptions(engine, [block.id]) };
};

/** Runs the choice of a menu entry whose title matches, then reads the block back from the engine. */
const choose = (block: MarBlock, title: string, choice: string): MarBlock => {
  const { engine, options } = menuOf(block);
  const entry = options.find((option) => option.title === title);
  const run = entry?.choices?.find((item) => item.title === choice)?.run;
  if (!run) throw new Error(`no choice "${choice}" under "${title}"`);
  run();
  return engine.doc.value.blocks[block.id] as MarBlock;
};

const settingNames = (kind: string): string[] => blockSettings(kind).map((setting) => setting.name);

describe("the framing settings of a picture, a video and an image grid", () => {
  it("are declared by the blocks that carry them", () => {
    for (const kind of ["image", "video", "imageGrid"]) {
      expect(settingNames(kind)).toEqual(expect.arrayContaining(["size", "aspect", "frame"]));
    }
    expect(settingNames("video")).toEqual(expect.arrayContaining(["poster", "objectFit"]));
    expect(settingNames("imageGrid")).toEqual(expect.arrayContaining(["objectFit"]));
    expect(settingNames("paragraph")).not.toContain("frame");
  });

  it("starts a new block with none of them set, so the stored documents draw as they did", () => {
    expect(makeBlock("image").options).not.toHaveProperty("size");
    expect(makeBlock("video").options).not.toHaveProperty("poster");
    expect(makeBlock("imageGrid").options).not.toHaveProperty("frame");
  });
});

describe("size", () => {
  it("draws a picture, a video and an image grid at the share of the column it sets", () => {
    expect(drawn(makeBlock("image", { src: PICTURE, size: "medium" }))).toContain("mar-be-media-medium");
    expect(drawn(makeBlock("image", { src: PICTURE, size: "small" }))).toContain("mar-be-media-small");
    expect(drawn(makeBlock("video", { readonlyDisplay: "block", src: VIDEO, size: "small" }))).toContain("mar-be-media-small");
    expect(drawn(makeBlock("imageGrid", { images: [PICTURE], size: "medium" }))).toContain("mar-be-media-medium");
  });

  it("draws nothing extra for full size", () => {
    expect(drawn(makeBlock("image", { src: PICTURE }))).not.toMatch(/mar-be-media-(small|medium)/);
    expect(drawn(makeBlock("image", { src: PICTURE, size: "full" }))).not.toMatch(/mar-be-media-(small|medium)/);
  });

  it("is chosen in the block menu, and full clears it", () => {
    const block = makeBlock("image", { src: PICTURE });
    expect(choose(block, "Size", "Small").options.size).toBe("small");
    expect(choose({ ...block, options: { ...block.options, size: "small" } }, "Size", "Full").options.size).toBeNull();
  });

  it("round trips through JSON, YAML and Markdown", () => {
    const block = makeBlock("image", { src: PICTURE, size: "medium" });
    for (const read of Object.values(through)) expect(read(block).options.size).toBe("medium");
  });
});

describe("aspect", () => {
  it("draws the frame at the shape of its ratio", () => {
    expect(drawn(makeBlock("image", { src: PICTURE, aspect: "16:9" }))).toContain("aspect-ratio:16 / 9");
    expect(drawn(makeBlock("imageGrid", { images: [PICTURE], aspect: "1:1" }))).toContain("aspect-ratio:1 / 1");
    expect(drawn(makeBlock("video", { readonlyDisplay: "block", src: VIDEO, aspect: "4:3" }))).toContain("aspect-ratio:4 / 3");
  });

  it("reads a ratio written as a width to height pair and ignores one with no shape", () => {
    expect(drawn(makeBlock("image", { src: PICTURE, aspect: "16/9" }))).toContain("aspect-ratio:16 / 9");
    expect(drawn(makeBlock("image", { src: PICTURE, aspect: "wide" }))).not.toContain("aspect-ratio");
  });

  it("is chosen in the block menu, and free clears it", () => {
    const block = makeBlock("image", { src: PICTURE });
    expect(choose(block, "Aspect", "9:16").options.aspect).toBe("9:16");
    expect(choose({ ...block, options: { ...block.options, aspect: "9:16" } }, "Aspect", "Free").options.aspect).toBeNull();
  });

  it("round trips through JSON, YAML and Markdown", () => {
    const block = makeBlock("video", { src: VIDEO, aspect: "16:9" });
    for (const read of Object.values(through)) expect(read(block).options.aspect).toBe("16:9");
  });
});

describe("frame: focal x and y, and zoom", () => {
  it("keeps the region a frame shows inside the picture, with width and height from 0.05 to 1", () => {
    expect(mediaFrame({ x: 0.9, y: 0, width: 0.5, height: 0.01 })).toEqual({ x: 0.5, y: 0, width: 0.5, height: 0.05 });
    expect(mediaFrame({ x: 0, y: 0, width: 2, height: 2 })).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(mediaFrame({ x: "0", y: 0, width: 1, height: 1 })).toBeNull();
  });

  it("draws the picture enlarged to the region, moved by its edge", () => {
    const frame = { x: 0.25, y: 0, width: 0.5, height: 1 };
    const text = drawn(makeBlock("image", { src: PICTURE, aspect: "1:1", frame }));
    expect(text).toContain("width:200%");
    expect(text).toContain("height:100%");
    expect(text).toContain("translate(-25%, 0%)");
  });

  it("needs a shape to show a region in, so a bare picture ignores its frame", () => {
    expect(drawn(makeBlock("image", { src: PICTURE, frame: { x: 0.25, y: 0, width: 0.5, height: 1 } }))).not.toContain("max-width:none");
  });

  it("is zoomed, and focused across and down, in the block menu", () => {
    const block = makeBlock("image", { src: PICTURE });
    const zoomed = choose(block, "Zoom", "2x");
    expect(zoomed.options.frame).toEqual({ x: 0.25, y: 0.25, width: 0.5, height: 0.5 });
    expect(choose(zoomed, "Focus across", "Left").options.frame).toEqual({ x: 0, y: 0.25, width: 0.5, height: 0.5 });
    expect(choose(zoomed, "Focus down", "Bottom").options.frame).toEqual({ x: 0.25, y: 0.5, width: 0.5, height: 0.5 });
    expect(choose(zoomed, "Zoom", "1x").options.frame).toBeNull();
  });

  it("carries a region on an image grid cell", () => {
    const frame = { x: 0, y: 0, width: 0.5, height: 0.5 };
    const grid = makeBlock("imageGrid", { images: [{ src: PICTURE, frame }, PICTURE], aspect: "1:1" });
    expect(drawn(grid)).toContain("translate(0%, 0%)");
    expect(drawn(grid)).toContain("width:200%");
  });

  it("round trips through JSON, YAML and Markdown", () => {
    const frame = { x: 0.1, y: 0.2, width: 0.5, height: 0.4 };
    const block = makeBlock("image", { src: PICTURE, frame, aspect: "4:3" });
    for (const read of Object.values(through)) expect(read(block).options.frame).toEqual(frame);
  });
});

describe("objectFit", () => {
  it("fills the frame of a video or a grid picture cropped, or fits it whole", () => {
    expect(drawn(makeBlock("video", { readonlyDisplay: "block", src: VIDEO, objectFit: "contain" }))).toContain("object-fit:contain");
    expect(drawn(makeBlock("imageGrid", { images: [PICTURE], objectFit: "contain" }))).toContain("object-fit:contain");
    expect(drawn(makeBlock("imageGrid", { images: [PICTURE] }))).not.toContain("object-fit");
  });

  it("is chosen in the menu of a video and of an image grid", () => {
    expect(choose(makeBlock("video", { src: VIDEO }), "Content fit", "Contain").options.objectFit).toBe("contain");
    expect(choose(makeBlock("imageGrid", { images: [] }), "Content fit", "Contain").options.objectFit).toBe("contain");
  });

  it("round trips through JSON, YAML and Markdown", () => {
    const block = makeBlock("imageGrid", { images: [PICTURE], objectFit: "contain" });
    for (const read of Object.values(through)) expect(read(block).options.objectFit).toBe("contain");
  });
});

describe("poster", () => {
  it("draws the still of a video before it plays", () => {
    const poster = "https://example.test/poster.jpg";
    expect(drawn(makeBlock("video", { readonlyDisplay: "block", src: VIDEO, poster }))).toContain(`"poster":"${poster}"`);
    expect(drawn(makeBlock("video", { readonlyDisplay: "block", src: VIDEO }))).not.toContain("poster");
  });

  it("is set from the picture picker in the block menu", () => {
    const { options } = menuOf(makeBlock("video", { src: VIDEO }));
    expect(options.map((option) => option.title)).toContain("Poster");
  });

  it("round trips through JSON, YAML and Markdown", () => {
    const block = makeBlock("video", { src: VIDEO, poster: "https://example.test/poster.jpg" });
    for (const read of Object.values(through)) expect(read(block).options.poster).toBe("https://example.test/poster.jpg");
  });
});

describe("the highlight tone of a callout", () => {
  it("draws with the highlight class, on the host highlight ground", () => {
    expect(drawn(makeBlock("callout", { variant: "highlight", icon: "sparkles" }))).toContain("mar-callout-highlight");
  });

  it("is offered in the callout style menu", () => {
    const { options } = menuOf(makeBlock("callout", { variant: "info" }));
    const style = options.find((option) => option.title === "Style");
    expect(style?.choices?.map((choice) => choice.title)).toContain("Highlight");
  });

  it("is written to email in its own colours", () => {
    expect(marDocumentToEmailHtml(docOf(makeBlock("callout", { variant: "highlight", icon: "sparkles" })))).toContain("#eef2ff");
  });

  it("round trips through Markdown as the highlight alert", () => {
    const block = makeBlock("callout", { variant: "highlight", icon: "sparkles" });
    expect(marDocumentToMarkdown(docOf(block), { frontmatter: false })).toContain(":::highlight");
    expect(through.markdown(block).options.variant).toBe("highlight");
  });
});

describe("the block class of a picture", () => {
  it("is added to the element of the picture, which the Svelte reader draws through the same drawing", () => {
    const block = { ...makeBlock("image", { src: PICTURE }), attr: { class: "host-note" } };
    expect(drawn(block)).toContain("host-note");
  });
});
