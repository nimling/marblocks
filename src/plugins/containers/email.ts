import type { EmailKit, EmailWriter } from "../../formats/emailHooks";
import type { MarBlock, MarDocument } from "../../model/types";
import type { EmailContext } from "../../formats/emailHooks";

/** The email of the containers kinds. */
export const emailContainers = (kit: EmailKit): Record<string, EmailWriter> => {
  const { TEXT, MUTED, BORDER, PANEL, SURFACE, LINK, FONT, escapeText, escapeAttr, option, numberOption, listOption, childIds, panel, kindLabel, textPanel, children, blockOf } = kit;

  const calloutTones: Record<string, { bg: string; fg: string; border: string }> = {
    info: { bg: "#eff6ff", fg: "#1d4ed8", border: "#bfdbfe" },
    success: { bg: "#ecfdf5", fg: "#047857", border: "#a7f3d0" },
    warn: { bg: "#fffbeb", fg: "#b45309", border: "#fde68a" },
    danger: { bg: "#fef2f2", fg: "#b91c1c", border: "#fecaca" },
    neutral: { bg: PANEL, fg: TEXT, border: BORDER },
    tip: { bg: "#fff7ed", fg: "#c2410c", border: "#fed7aa" },
    note: { bg: "#eff6ff", fg: "#1d4ed8", border: "#bfdbfe" },
    warning: { bg: "#fffbeb", fg: "#b45309", border: "#fde68a" },
    check: { bg: "#ecfdf5", fg: "#047857", border: "#a7f3d0" },
    abstract: { bg: "#f0fdfa", fg: "#0f766e", border: "#99f6e4" },
    question: { bg: "#fefce8", fg: "#a16207", border: "#fef08a" },
    failure: { bg: "#fef2f2", fg: "#b91c1c", border: "#fecaca" },
    bug: { bg: "#faf5ff", fg: "#7e22ce", border: "#e9d5ff" },
    example: { bg: "#faf5ff", fg: "#7e22ce", border: "#e9d5ff" },
    quote: { bg: PANEL, fg: MUTED, border: BORDER },
    highlight: { bg: "#eef2ff", fg: "#4338ca", border: "#c7d2fe" },
  };

  const calloutEmail = (doc: MarDocument, block: MarBlock, ctx: EmailContext): string => {
    const tone = calloutTones[option(block, "variant")] ?? calloutTones.info;
    const inner = childIds(block)
      .map((childId) => blockOf(doc, childId, ctx))
      .join("");
    const title = block.options.title == null ? option(block, "variant") || "info" : option(block, "title");
    return panel((title ? kindLabel(title, tone.fg) : "") + inner, tone.bg, tone.border);
  };

  const columnListEmail = (doc: MarDocument, block: MarBlock, ctx: EmailContext): string => {
    const columns = childIds(block)
      .map((id) => doc.blocks[id])
      .filter((column): column is MarBlock => column !== undefined);
    if (!columns.length) return "";
    const total = columns.reduce(
      (sum, column) => sum + Math.max(1, numberOption(column, "span") || 1),
      0,
    );
    const cells = columns
      .map((column) => {
        const span = Math.max(1, numberOption(column, "span") || 1);
        const width = Math.floor((span / total) * 100);
        const inner = childIds(column)
          .map((childId) => blockOf(doc, childId, ctx))
          .join("");
        return `<td width="${width}%" valign="top" style="padding:0 8px 0 0;font-family:${FONT};color:${TEXT};">${inner}</td>`;
      })
      .join("");
    return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;margin:0 0 16px 0;"><tr>${cells}</tr></table>`;
  };

  return {
    callout: ({ doc, block, ctx }) => calloutEmail(doc, block, ctx),
    columnList: ({ doc, block, ctx }) => columnListEmail(doc, block, ctx),
    column: ({ doc, block, ctx }) => children(doc, block, ctx),
    tab: ({ doc, block, ctx }) => {
      const label = option(block, "label");
      const head = label
        ? `<div style="font-weight:600;font-size:15px;color:${TEXT};margin:0 0 8px 0;">${escapeText(label)}</div>`
        : "";
      return head + children(doc, block, ctx);
    },
    component: ({ doc, block, ctx }) => textPanel("Component", [option(block, "component")]) + children(doc, block, ctx),
    feature: ({ doc, block, ctx }) => {
      const title = escapeText(option(block, "title"));
      const link = option(block, "link");
      const head = title
        ? `<div style="font-weight:600;font-size:16px;color:${TEXT};margin:0 0 6px 0;">${link ? `<a href="${escapeAttr(link)}" style="color:${TEXT};text-decoration:none;">${title}</a>` : title}</div>`
        : "";
      return panel(head + children(doc, block, ctx), SURFACE, BORDER);
    },
    actions: ({ block }) => {
      const links = listOption(block, "items")
        .map((item) => {
          const { text, link, variant } = item as Record<string, unknown>;
          const look =
            variant === "secondary"
              ? `background-color:${SURFACE};color:${TEXT};border:1px solid ${BORDER};`
              : variant === "ghost"
                ? `color:${MUTED};`
                : `background-color:${LINK};color:${SURFACE};`;
          return `<a href="${escapeAttr(String(link ?? ""))}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 20px;border-radius:6px;font-family:${FONT};font-size:15px;font-weight:600;text-decoration:none;${look}">${escapeText(String(text ?? ""))}</a>`;
        })
        .join("");
      const align = ({ center: "center", end: "right" } as Record<string, string>)[option(block, "align")] ?? "left";
      return links ? `<div style="margin:0 0 16px 0;text-align:${align};">${links}</div>` : "";
    },
    toggle: ({ doc, block, ctx }) => {
      const summary = option(block, "summary");
      const head = summary
        ? `<div style="font-weight:600;font-size:15px;color:${TEXT};margin:0 0 8px 0;">${escapeText(summary)}</div>`
        : "";
      return panel(head + children(doc, block, ctx), PANEL, BORDER);
    },
    section: ({ doc, block, ctx }) => {
      const heading = option(block, "heading");
      const head = heading
        ? `<h2 style="margin:20px 0 10px 0;font-family:${FONT};font-size:24px;font-weight:700;color:${TEXT};">${escapeText(heading)}</h2>`
        : "";
      return head + children(doc, block, ctx);
    },
  };
};
