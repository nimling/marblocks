import type { EmailKit, EmailWriter } from "../../formats/emailHooks";
import type { BlockId, MarBlock, MarDocument } from "../../model/types";
import type { EmailContext } from "../../formats/emailHooks";

/** The email of the layout kinds. */
export const emailLayout = (kit: EmailKit): Record<string, EmailWriter> => {
  const { TEXT, FONT, childIds, children, blockOf } = kit;

  const splitEmail = (doc: MarDocument, block: MarBlock, ctx: EmailContext, across: boolean): string => {
    const panes = childIds(block);
    if (!panes.length) return "";
    const width = Math.floor(100 / panes.length);
    const cell = (id: BlockId, wide: boolean): string =>
      `<td${wide ? ` width="${width}%"` : ""} valign="top" style="padding:0 8px 0 0;font-family:${FONT};color:${TEXT};">${childIds(doc.blocks[id] as MarBlock)
        .map((childId) => blockOf(doc, childId, ctx))
        .join("")}</td>`;
    const rows = across ? `<tr>${panes.map((id) => cell(id, true)).join("")}</tr>` : panes.map((id) => `<tr>${cell(id, false)}</tr>`).join("");
    return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;width:100%;margin:0 0 16px 0;"><tbody>${rows}</tbody></table>`;
  };

  return {
    verticalSplit: ({ doc, block, ctx }) => splitEmail(doc, block, ctx, true),
    horizontalSplit: ({ doc, block, ctx }) => splitEmail(doc, block, ctx, false),
    splitPane: ({ doc, block, ctx }) => children(doc, block, ctx),
  };
};
