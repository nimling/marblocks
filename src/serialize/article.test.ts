// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { makeBlock, makeDocument } from "../model/schema";
import type { MarBlock, MarDocument } from "../model/types";
import { marDocumentToHtml } from "./htmlSerialize";
import { marDocumentFromHtml } from "./htmlParse";
import { marDocumentFromMarkdown, marDocumentToMarkdown } from "./markdown";
import { MAR_EMAIL_WIDTH, marDocumentToEmailHtml } from "./emailSerialize";

const docOf = (block: MarBlock): MarDocument =>
  makeDocument([block.id], { [block.id]: block });

const firstBlock = (doc: MarDocument): MarBlock => {
  const id = doc.root[0] as string;
  return doc.blocks[id] as MarBlock;
};

const full = {
  articleId: "art-1",
  design: "mosaic",
  title: "Quarterly results",
  description: "What changed this quarter",
  date: "2026-03-14",
  author: "Ada Lovelace",
  imageUrl: "https://example.com/cover.png",
  tags: ["a", "b"],
  url: "https://example.com/articles/1",
};

describe("article block defaults", () => {
  it("carries every option at its default and the data category", () => {
    const block = makeBlock("article");
    expect(block.kind).toBe("article");
    expect(block.type).toBe("data");
    expect(block.options).toEqual({
      articleId: null,
      design: "uniform",
      radius: "default",
      arrange: "above",
      teaser: "long",
      links: "all",
      title: "",
      description: "",
      date: null,
      author: "",
      imageUrl: null,
      tags: [],
      url: null,
    });
  });

  it("lets a given option replace its default", () => {
    const block = makeBlock("article", { design: "text", title: "Hello" });
    expect(block.options.design).toBe("text");
    expect(block.options.title).toBe("Hello");
    expect(block.options.tags).toEqual([]);
  });
});

describe("article block html", () => {
  it("keeps every option through the html round trip", () => {
    const html = marDocumentToHtml(docOf(makeBlock("article", full)));
    const back = firstBlock(marDocumentFromHtml(html));
    expect(back.kind).toBe("article");
    expect(back.options.articleId).toBe("art-1");
    expect(back.options.design).toBe("mosaic");
    expect(back.options.title).toBe("Quarterly results");
    expect(back.options.description).toBe("What changed this quarter");
    expect(back.options.date).toBe("2026-03-14");
    expect(back.options.author).toBe("Ada Lovelace");
    expect(back.options.imageUrl).toBe("https://example.com/cover.png");
    expect(back.options.tags).toEqual(["a", "b"]);
    expect(back.options.url).toBe("https://example.com/articles/1");
  });

  it("writes no data-design for the uniform design", () => {
    const html = marDocumentToHtml(docOf(makeBlock("article", { ...full, design: "uniform" })));
    expect(html).toContain('data-type="article"');
    expect(html).not.toContain("data-design");
    expect(firstBlock(marDocumentFromHtml(html)).options.design).toBe("uniform");
  });

  it("writes data-design for the mosaic design", () => {
    const html = marDocumentToHtml(docOf(makeBlock("article", { design: "mosaic" })));
    expect(html).toContain('data-design="mosaic"');
  });

  it("writes no data-tags for a block without tags", () => {
    const html = marDocumentToHtml(docOf(makeBlock("article", { ...full, tags: [] })));
    expect(html).not.toContain("data-tags");
    expect(firstBlock(marDocumentFromHtml(html)).options.tags).toEqual([]);
  });

  it("reads an unset date, image url and url back as falsy", () => {
    const html = marDocumentToHtml(docOf(makeBlock("article", { articleId: "art-2" })));
    const back = firstBlock(marDocumentFromHtml(html));
    expect(back.options.articleId).toBe("art-2");
    expect(back.options.date).toBeFalsy();
    expect(back.options.imageUrl).toBeFalsy();
    expect(back.options.url).toBeFalsy();
  });
});

describe("article block markdown", () => {
  it("writes a fence starting with article and the options json, with an empty body", () => {
    const md = marDocumentToMarkdown(docOf(makeBlock("article", full)));
    const lines = md.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(`\`\`\`article ${JSON.stringify(makeBlock("article", full).options)}`);
    expect(lines[0]?.startsWith("```article {")).toBe(true);
    expect(lines[1]).toBe("```");
  });

  it("keeps every option through the markdown round trip", () => {
    const md = marDocumentToMarkdown(docOf(makeBlock("article", full)));
    const back = firstBlock(marDocumentFromMarkdown(md));
    expect(back.kind).toBe("article");
    expect(back.options).toEqual({
      ...full,
      radius: "default",
      arrange: "above",
      teaser: "long",
      links: "all",
    });
  });

  it("reads an option left out at its default", () => {
    const md = '```article {"articleId":"art-3","title":"Only a title"}\n```';
    const back = firstBlock(marDocumentFromMarkdown(md));
    expect(back.kind).toBe("article");
    expect(back.options).toEqual({
      articleId: "art-3",
      design: "uniform",
      radius: "default",
      arrange: "above",
      teaser: "long",
      links: "all",
      title: "Only a title",
      description: "",
      date: null,
      author: "",
      imageUrl: null,
      tags: [],
      url: null,
    });
  });
});

describe("article block email", () => {
  it("draws the title as a link, the byline, the description, the image and a Read more link", () => {
    const html = marDocumentToEmailHtml(
      docOf(makeBlock("article", { ...full, design: "uniform", date: "2026-03-14T09:30:00Z" })),
    );
    expect(html).toMatch(/<a href="https:\/\/example\.com\/articles\/1"[^>]*>Quarterly results<\/a>/);
    expect(html).toContain("What changed this quarter");
    expect(html).toContain("Ada Lovelace · 2026-03-14<");
    expect(html).not.toContain("T09:30");
    expect(html).toContain('<img src="https://example.com/cover.png"');
    expect(html).toMatch(/<a href="https:\/\/example\.com\/articles\/1"[^>]*>Read more<\/a>/);
  });

  it("draws no image for the text design", () => {
    const html = marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, design: "text" })));
    expect(html).not.toContain("<img");
    expect(html).toContain("Quarterly results");
    expect(html).toContain("Read more");
  });

  it("keeps the bordered card for the uniform design and for a design left out", () => {
    const uniform = marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, design: "uniform" })));
    const missing = marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, design: undefined })));
    for (const html of [uniform, missing]) {
      expect(html).toMatch(/padding:16px;background-color:[^;]+;border:1px solid [^;]+;border-radius:/);
    }
  });

  it("draws the mosaic design without the border and the card background", () => {
    const html = marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, design: "mosaic" })));
    expect(html).toContain("padding:16px;border-radius:6px;");
    expect(html).not.toContain("border:1px solid");
    expect(html).toContain("Quarterly results");
  });

  it("draws the text design without the border and the card background", () => {
    const html = marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, design: "text" })));
    expect(html).toContain("padding:16px;border-radius:6px;");
    expect(html).not.toContain("border:1px solid");
  });

  it("draws the mosaic design without the border when the image sits beside the text", () => {
    const html = marDocumentToEmailHtml(
      docOf(makeBlock("article", { ...full, design: "mosaic", arrange: "left" })),
    );
    expect(html).toContain('<td width="40%"');
    expect(html).toContain("padding:16px;border-radius:6px;");
    expect(html).not.toContain("border:1px solid");
  });

  it("draws the title in a plain span and no Read more without a url", () => {
    const html = marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, url: null, imageUrl: null })));
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("Read more");
    expect(html).toMatch(/<span[^>]*>Quarterly results<\/span>/);
  });

  it("draws nothing for an article with no title and no articleId", () => {
    const withArticle = marDocumentToEmailHtml(
      docOf(makeBlock("article", { description: "Orphan teaser", author: "Nobody", url: "https://example.com/x" })),
    );
    const empty = marDocumentToEmailHtml(makeDocument());
    expect(withArticle).toBe(empty);
    expect(withArticle).not.toContain("Orphan teaser");
    expect(withArticle).not.toContain("Read more");
  });

  it("escapes a title with angle brackets and ampersands", () => {
    const html = marDocumentToEmailHtml(
      docOf(makeBlock("article", { ...full, title: "<b>R&D</b> & more" })),
    );
    expect(html).toContain("&lt;b&gt;R&amp;D&lt;/b&gt; &amp; more");
    expect(html).not.toContain("<b>R&D</b>");
  });
});

describe("article block style html", () => {
  it("writes no style attribute for the defaults", () => {
    const html = marDocumentToHtml(docOf(makeBlock("article", full)));
    expect(html).not.toContain("data-radius");
    expect(html).not.toContain("data-arrange");
    expect(html).not.toContain("data-teaser");
    expect(html).not.toContain("data-links");
  });

  it("keeps radius, arrange, teaser and links through the html round trip", () => {
    const html = marDocumentToHtml(
      docOf(makeBlock("article", { ...full, radius: "field", arrange: "left", teaser: "short", links: "more" })),
    );
    expect(html).toContain('data-radius="field"');
    expect(html).toContain('data-arrange="left"');
    expect(html).toContain('data-teaser="short"');
    expect(html).toContain('data-links="more"');
    const back = firstBlock(marDocumentFromHtml(html));
    expect(back.options.radius).toBe("field");
    expect(back.options.arrange).toBe("left");
    expect(back.options.teaser).toBe("short");
    expect(back.options.links).toBe("more");
  });

  it("reads html without the attributes back at the defaults", () => {
    const html = marDocumentToHtml(docOf(makeBlock("article", full)));
    const back = firstBlock(marDocumentFromHtml(html));
    expect(back.options.radius).toBe("default");
    expect(back.options.arrange).toBe("above");
    expect(back.options.teaser).toBe("long");
    expect(back.options.links).toBe("all");
  });
});

describe("article block email radius", () => {
  const cardRadius = (radius?: string): string | undefined => {
    const html = marDocumentToEmailHtml(docOf(makeBlock("article", radius ? { ...full, radius } : full)));
    return /padding:16px;[^"]*?border-radius:([^;]+);/.exec(html)?.[1];
  };

  it("rounds the card 6px by default and for block", () => {
    expect(cardRadius()).toBe("6px");
    expect(cardRadius("default")).toBe("6px");
    expect(cardRadius("block")).toBe("6px");
  });

  it("draws a square card for none", () => {
    expect(cardRadius("none")).toBe("0");
  });

  it("rounds the card 12px for field and content", () => {
    expect(cardRadius("field")).toBe("12px");
    expect(cardRadius("content")).toBe("12px");
  });
});

describe("article block email arrange", () => {
  const emailOf = (arrange: string): string =>
    marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, arrange })));

  it("stacks the image above the text for above, in one cell", () => {
    const html = emailOf("above");
    expect(html).not.toContain('<td width="40%"');
    expect(html).not.toContain('<td width="60%"');
    expect(html.indexOf("<img")).toBeGreaterThan(-1);
    expect(html.indexOf("<img")).toBeLessThan(html.indexOf("Quarterly results"));
  });

  it("puts the image in a 40% cell before a 60% text cell for left", () => {
    const html = emailOf("left");
    const image = html.indexOf('<td width="40%"');
    const text = html.indexOf('<td width="60%"');
    expect(image).toBeGreaterThan(-1);
    expect(text).toBeGreaterThan(image);
    expect(html.indexOf("<img")).toBeGreaterThan(image);
    expect(html.indexOf("<img")).toBeLessThan(text);
    expect(html.indexOf(">Quarterly results<")).toBeGreaterThan(text);
  });

  it("puts the 60% text cell before the 40% image cell for right", () => {
    const html = emailOf("right");
    const image = html.indexOf('<td width="40%"');
    const text = html.indexOf('<td width="60%"');
    expect(text).toBeGreaterThan(-1);
    expect(image).toBeGreaterThan(text);
    expect(html.indexOf(">Quarterly results<")).toBeGreaterThan(text);
    expect(html.indexOf(">Quarterly results<")).toBeLessThan(image);
    expect(html.indexOf("<img")).toBeGreaterThan(image);
  });

  it("draws no image and no nested table for none", () => {
    const html = emailOf("none");
    expect(html).not.toContain("<img");
    expect(html).not.toContain('<td width="40%"');
    expect(html).toContain("Quarterly results");
  });

  it("draws no side by side cells for left without an image", () => {
    const html = marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, imageUrl: null, arrange: "left" })));
    expect(html).not.toContain('<td width="40%"');
    expect(html).toContain("Quarterly results");
  });
});

describe("article block email teaser", () => {
  const words = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
  const teaserOf = (teaser: string, description = words): string => {
    const html = marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, description, teaser })));
    const found = /<div style="margin:8px 0 0 0;font-size:14px;line-height:1.5;[^"]*">([^<]*)<\/div>/.exec(html);
    return found?.[1] ?? "";
  };

  it("clips short at 120 characters on a word boundary with an ellipsis", () => {
    const text = teaserOf("short");
    expect(text.endsWith("…")).toBe(true);
    const kept = text.slice(0, -1);
    expect(kept.length).toBeLessThanOrEqual(120);
    expect(kept.length).toBeGreaterThan(100);
    expect(words.startsWith(kept)).toBe(true);
    expect(words[kept.length]).toBe(" ");
  });

  it("clips long at 300 characters on a word boundary with an ellipsis", () => {
    const text = teaserOf("long");
    expect(text.endsWith("…")).toBe(true);
    const kept = text.slice(0, -1);
    expect(kept.length).toBeLessThanOrEqual(300);
    expect(kept.length).toBeGreaterThan(280);
    expect(words.startsWith(kept)).toBe(true);
    expect(words[kept.length]).toBe(" ");
  });

  it("keeps the whole description for full", () => {
    expect(teaserOf("full")).toBe(words);
  });

  it("does not clip a description within the limit", () => {
    expect(teaserOf("short", "A short teaser")).toBe("A short teaser");
  });
});

describe("article block email links", () => {
  const emailOf = (links: string): string =>
    marDocumentToEmailHtml(docOf(makeBlock("article", { ...full, links })));
  const url = "https://example.com/articles/1";
  const titleLink = new RegExp(`<a href="${url.replace(/[./]/g, "\\$&")}"[^>]*>Quarterly results</a>`);
  const imageLink = new RegExp(`<a href="${url.replace(/[./]/g, "\\$&")}"[^>]*><img `);
  const moreLink = new RegExp(`<a href="${url.replace(/[./]/g, "\\$&")}"[^>]*>Read more</a>`);

  it("links the title, the image and Read more for all", () => {
    const html = emailOf("all");
    expect(html).toMatch(titleLink);
    expect(html).toMatch(imageLink);
    expect(html).toMatch(moreLink);
  });

  it("links the title and the image but draws no Read more for title", () => {
    const html = emailOf("title");
    expect(html).toMatch(titleLink);
    expect(html).toMatch(imageLink);
    expect(html).not.toContain("Read more");
  });

  it("links only Read more for more", () => {
    const html = emailOf("more");
    expect(html).toMatch(moreLink);
    expect(html).not.toMatch(titleLink);
    expect(html).not.toMatch(imageLink);
    expect(html).toMatch(/<span[^>]*>Quarterly results<\/span>/);
    expect(html).toContain("<img");
  });

  it("draws no link at all for none", () => {
    const html = emailOf("none");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("Read more");
    expect(html).toContain("Quarterly results");
  });
});

describe("document email page padding", () => {
  const article = makeBlock("article", full);
  const docWith = (page?: Record<string, unknown>, width = ""): MarDocument => {
    const base = docOf(article);
    return { ...base, width, page: { ...base.page, ...page } } as MarDocument;
  };
  const outer = (html: string): string => /<td align="center" style="([^"]*)">/.exec(html)?.[1] ?? "";
  const inner = (html: string): string => /<td style="(padding:[^"]*font-family[^"]*)">/.exec(html)?.[1] ?? "";
  const card = (html: string): string => /<table[^>]*max-width:[^"]*"/.exec(html)?.[0] ?? "";

  it("makes the page edge to edge for 0", () => {
    const html = marDocumentToEmailHtml(docWith({ padding: 0 }));
    expect(outer(html)).toBe("padding:0;");
    expect(inner(html).startsWith("padding:0px;")).toBe(true);
    expect(card(html)).toContain("border-radius:0;");
  });

  it("pads 16px inside for 16", () => {
    const html = marDocumentToEmailHtml(docWith({ padding: 16 }));
    expect(inner(html).startsWith("padding:16px;")).toBe(true);
    expect(outer(html)).toBe("padding:24px 12px;");
    expect(card(html)).toContain("border-radius:8px;");
  });

  it("pads 32px inside for 32", () => {
    const html = marDocumentToEmailHtml(docWith({ padding: 32 }));
    expect(inner(html).startsWith("padding:32px;")).toBe(true);
    expect(outer(html)).toBe("padding:24px 12px;");
    expect(card(html)).toContain("border-radius:8px;");
  });

  it("pads 72px inside for 72", () => {
    const html = marDocumentToEmailHtml(docWith({ padding: 72 }));
    expect(inner(html).startsWith("padding:72px;")).toBe(true);
    expect(outer(html)).toBe("padding:24px 12px;");
    expect(card(html)).toContain("border-radius:8px;");
  });

  it("makes a new document 48", () => {
    expect(makeDocument().page.padding).toBe(48);
  });

  it("serializes a document without page padding exactly as 48", () => {
    const base = docOf(article);
    const { padding: _padding, ...pageWithout } = base.page;
    const bare = { ...base, page: pageWithout } as unknown as MarDocument;
    const html = marDocumentToEmailHtml(bare);
    expect(html).toBe(marDocumentToEmailHtml(docWith({ padding: 48 })));
    expect(inner(html).startsWith("padding:48px;")).toBe(true);
    expect(outer(html)).toBe("padding:24px 12px;");
  });

  it("serializes a document without a page at all as 48", () => {
    const base = docOf(article);
    const bare = { ...base, page: undefined } as unknown as MarDocument;
    expect(marDocumentToEmailHtml(bare)).toBe(marDocumentToEmailHtml(docWith({ padding: 48 })));
  });
});

describe("document email width", () => {
  const article = makeBlock("article", full);
  const docOfWidth = (width: string): MarDocument => ({ ...docOf(article), width });

  it("exports the email width as 600", () => {
    expect(MAR_EMAIL_WIDTH).toBe(600);
  });

  it("defaults the table to 600 wide", () => {
    const html = marDocumentToEmailHtml(docOfWidth(""));
    expect(html).toContain('width="600"');
    expect(html).toContain("max-width:600px");
  });

  it("uses a document width in px as the table width", () => {
    const html = marDocumentToEmailHtml(docOfWidth("480px"));
    expect(html).toContain('width="480"');
    expect(html).toContain("max-width:480px");
    expect(html).not.toContain("max-width:600px");
  });

  it("ignores a document width that is not px", () => {
    const html = marDocumentToEmailHtml(docOfWidth("80%"));
    expect(html).toContain("max-width:600px");
  });

  it("lets the width option win over the document width", () => {
    const html = marDocumentToEmailHtml(docOfWidth("480px"), { width: 520 });
    expect(html).toContain("max-width:520px");
    expect(html).not.toContain("max-width:480px");
  });
});
