import type { EmailKit, EmailWriter } from "../../formats/emailHooks";
import type { BlockId, MarBlock, MarDocument } from "../../model/types";

/** The email of the data kinds. */
export const emailData = (kit: EmailKit): Record<string, EmailWriter> => {
  const { TEXT, MUTED, BORDER, PANEL, SURFACE, LINK, escapeText, escapeAttr, option, numberOption, listOption, deltaOf, deltaText, childIds, teaserLimit, panel, kindLabel, linkPanel, textPanel, bulletPanel, captionOf } = kit;

  const articleRadii: Record<string, string> = {
    default: "6px",
    none: "0",
    block: "6px",
    field: "12px",
    content: "12px",
  };

  const articleEmail = (block: MarBlock): string => {
    const title = option(block, "title");
    if (!title && !option(block, "articleId")) return "";
    const url = option(block, "url");
    const imageUrl = option(block, "imageUrl");
    const arrange = option(block, "arrange") || "above";
    const links = option(block, "links") || "all";
    const titleUrl = links === "all" || links === "title" ? url : "";
    const moreUrl = links === "all" || links === "more" ? url : "";
    const limit = teaserLimit[option(block, "teaser") || "long"];
    const full = option(block, "description");
    const description =
      limit && full.length > limit ? full.slice(0, limit).replace(/\s+\S*$/, "") + "…" : full;
    const date = option(block, "date");
    const stamp = /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : date;
    const meta = [option(block, "author"), stamp].filter(Boolean).join(" · ");
    const beside = arrange === "left" || arrange === "right";
    const img =
      imageUrl && option(block, "design") !== "text" && arrange !== "none"
        ? `<img src="${escapeAttr(imageUrl)}" alt="${escapeAttr(title)}" width="100%" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:4px;margin:${beside ? "0" : "0 0 12px 0"};">`
        : "";
    const image =
      img && titleUrl
        ? `<a href="${escapeAttr(titleUrl)}" style="text-decoration:none;">${img}</a>`
        : img;
    const head = titleUrl
      ? `<a href="${escapeAttr(titleUrl)}" style="color:${LINK};text-decoration:underline;font-weight:600;font-size:16px;">${escapeText(title)}</a>`
      : `<span style="font-weight:600;font-size:16px;color:${TEXT};">${escapeText(title)}</span>`;
    const byline = meta
      ? `<div style="margin:4px 0 0 0;font-size:12px;color:${MUTED};">${escapeText(meta)}</div>`
      : "";
    const teaser = description
      ? `<div style="margin:8px 0 0 0;font-size:14px;line-height:1.5;color:${TEXT};">${escapeText(description)}</div>`
      : "";
    const more = moreUrl
      ? `<div style="margin:10px 0 0 0;font-size:13px;"><a href="${escapeAttr(moreUrl)}" style="color:${LINK};text-decoration:underline;">Read more</a></div>`
      : "";
    const text = head + byline + teaser + more;
    const radius = articleRadii[option(block, "radius") || "default"] ?? articleRadii.default;
    const design = option(block, "design");
    const bordered = design !== "mosaic" && design !== "text";
    if (!beside || !image) return panel((beside ? "" : image) + text, SURFACE, BORDER, radius, bordered);
    const imageCell = `<td width="40%" valign="top" style="width:40%;">${image}</td>`;
    const textCell = (gap: string): string =>
      `<td width="60%" valign="top" style="width:60%;padding:${gap};">${text}</td>`;
    const row =
      arrange === "left"
        ? imageCell + textCell("0 0 0 16px")
        : textCell("0 16px 0 0") + imageCell;
    return panel(
      `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;"><tr>${row}</tr></table>`,
      SURFACE,
      BORDER,
      radius,
      bordered,
    );
  };

  const countdownEmail = (block: MarBlock): string => {
    const target = option(block, "target");
    const parsed = target ? new Date(target) : null;
    const moment =
      parsed && !Number.isNaN(parsed.getTime()) ? parsed.toUTCString() : target;
    const body = moment
      ? `<div style="font-size:20px;font-weight:700;color:${TEXT};">${escapeText(moment)}</div>`
      : "";
    return panel(kindLabel("Countdown", MUTED) + body + captionOf(block), PANEL, BORDER);
  };

  const headingIds = (doc: MarDocument, ids: BlockId[], out: MarBlock[]): void => {
    for (const id of ids) {
      const block = doc.blocks[id];
      if (!block) continue;
      if (block.kind === "heading") out.push(block);
      headingIds(doc, childIds(block), out);
    }
  };

  const tableOfContentsEmail = (doc: MarDocument, block: MarBlock): string => {
    const found: MarBlock[] = [];
    headingIds(doc, doc.root, found);
    const items = found
      .map((heading) => {
        const level = Math.min(6, Math.max(1, numberOption(heading, "level") || 1));
        const text = deltaText(deltaOf(heading));
        if (!text) return "";
        return `<div style="margin:0 0 6px 0;padding-left:${(level - 1) * 16}px;font-size:14px;color:${TEXT};">${escapeText(text)}</div>`;
      })
      .filter(Boolean)
      .join("");
    const title =
      block.options.showTitle === false
        ? ""
        : `<div style="font-weight:700;font-size:16px;margin:0 0 10px 0;color:${TEXT};">Contents</div>`;
    return panel(title + items, PANEL, BORDER);
  };

  return {
    tableOfContents: ({ doc, block }) => tableOfContentsEmail(doc, block),
    pageBlock: ({ block }) => linkPanel("Page", option(block, "label") || "Page", "", ""),
    article: ({ block }) => articleEmail(block),
    weather: ({ block }) =>
      textPanel("Weather", [
        option(block, "label"),
        option(block, "address") || `${numberOption(block, "lat")}, ${numberOption(block, "lng")}`,
      ]),
    poll: ({ block }) => bulletPanel("Poll", option(block, "question"), listOption(block, "options").map(String)),
    countdown: ({ block }) => countdownEmail(block),
  };
};
