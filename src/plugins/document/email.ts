import type { EmailKit, EmailWriter } from "../../formats/emailHooks";

/** The email of the document kinds. */
export const emailDocument = (kit: EmailKit): Record<string, EmailWriter> => {
  const { children, paragraph, contentShapeOf } = kit;


  return {
    template: ({ doc, block, ctx, tight }) =>
      contentShapeOf(block) === "slot" ? children(doc, block, ctx) : paragraph(doc, block, tight),
  };
};
