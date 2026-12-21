import type { EmailKit, EmailWriter } from "../../formats/emailHooks";
import type { MarBlock } from "../../model/types";
import type { EmailContext } from "../../formats/emailHooks";
import { gridImage } from "./images";

/** The email of the media kinds. */
export const emailMedia = (kit: EmailKit): Record<string, EmailWriter> => {
  const { MUTED, BORDER, SURFACE, LINK, escapeText, escapeAttr, option, numberOption, listOption, hostOf, shell, panel, linkPanel, textPanel, captionOf } = kit;

  const bookmarkEmail = (block: MarBlock, ctx: EmailContext): string => {
    const url = option(block, "url");
    const preview = ctx.previews[url];
    if (!preview) return linkPanel("Link", url || "Link", url, "");
    const title = preview.title || url || "Link";
    const site = preview.siteName || hostOf(url);
    const image = preview.imageUrl
      ? `<a href="${escapeAttr(url)}" style="text-decoration:none;"><img src="${escapeAttr(preview.imageUrl)}" alt="${escapeAttr(title)}" width="100%" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:4px;margin:0 0 12px 0;"></a>`
      : "";
    const description = preview.description
      ? `<div style="margin:6px 0 0 0;font-size:14px;line-height:1.5;color:${MUTED};">${escapeText(preview.description)}</div>`
      : "";
    const foot = `<div style="margin:10px 0 0 0;font-size:12px;color:${MUTED};word-break:break-word;">${escapeText(site)}</div>`;
    const head = `<a href="${escapeAttr(url)}" style="color:${LINK};text-decoration:underline;font-weight:600;font-size:16px;">${escapeText(title)}</a>`;
    return panel(image + head + description + foot, SURFACE, BORDER);
  };

  const imageGridEmail = (block: MarBlock): string => {
    const images = listOption(block, "images").map((entry) => gridImage(entry).src).filter(Boolean);
    const caption = captionOf(block);
    if (!images.length) return caption ? shell(caption, "margin:0 0 16px 0;") : "";
    const columns = Math.max(1, numberOption(block, "columns") || 1);
    const gap = numberOption(block, "gap");
    const radius = numberOption(block, "radius");
    const cellWidth = Math.floor(100 / columns);
    const rows: string[] = [];
    for (let index = 0; index < images.length; index += columns) {
      const slice = images.slice(index, index + columns);
      const cells = slice
        .map(
          (src) =>
            `<td width="${cellWidth}%" valign="top" style="padding:${gap / 2}px;"><img src="${escapeAttr(src)}" alt="" width="100%" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:${radius}px;"></td>`,
        )
        .join("");
      const filler = "<td></td>".repeat(columns - slice.length);
      rows.push(`<tr>${cells}${filler}</tr>`);
    }
    return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;margin:0 0 16px 0;">${rows.join("")}</table>${caption}`;
  };

  return {
    imageGrid: ({ block }) => imageGridEmail(block),
    video: ({ block }) => linkPanel("Video", option(block, "name") || "Watch the video", option(block, "src"), option(block, "src")),
    audio: ({ block }) =>
      linkPanel(
        "Audio",
        option(block, "title") || option(block, "name") || "Listen",
        option(block, "src"),
        option(block, "description") || option(block, "src"),
      ),
    pdf: ({ block }) => linkPanel("PDF", option(block, "name") || "Open the document", option(block, "src"), option(block, "src")),
    file: ({ block }) => linkPanel("File", option(block, "name") || "Open the file", option(block, "url"), option(block, "mimeType")),
    embed: ({ block }) => linkPanel("Embed", option(block, "url") || "Open", option(block, "url"), ""),
    bookmark: ({ block, ctx }) => bookmarkEmail(block, ctx),
    linkPreview: ({ block, ctx }) => bookmarkEmail(block, ctx),
    meetingNotes: ({ block }) => textPanel("Meeting notes", [option(block, "transcript")]),
    map: ({ block }) =>
      textPanel("Map", [
        option(block, "label"),
        option(block, "address") || `${numberOption(block, "lat")}, ${numberOption(block, "lng")}`,
      ]),
  };
};
