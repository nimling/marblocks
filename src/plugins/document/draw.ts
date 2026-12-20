import type { MarBlock } from "../../model/types";
import type { DrawEnv, DrawKit } from "../../render/blocks";
import type { RenderElement, RenderTree } from "../../render/renderTypes";
import type { BlockDraw } from "../types";

/** The drawing of the document kinds: the template field and repeat, and the page break. */
export const drawDocument = (kit: DrawKit): Record<string, BlockDraw> => {
  const { el, option, blockAttrs, leafAttrs } = kit;

  const renderTemplate = (env: DrawEnv, block: MarBlock, childTree: RenderTree | null): RenderElement => {
    const reference = el("span", { class: "mar-be-template-ref", contenteditable: "false" }, [
      el("span", { class: "mar-be-template-open" }, [childTree ? "{range ." : "{."]),
      el("span", { class: "mar-be-template-field-text" }, [option(block, "field")]),
      el("span", { class: "mar-be-template-close" }, ["}"]),
    ]);
    if (!childTree) return el("div", leafAttrs(env, block, "mar-be-template mar-be-template-leaf"), [reference]);
    return el(
      "div",
      blockAttrs(block, `${env.blockClass(block.id)} mar-be-template mar-be-template-repeat`),
      [reference, el("div", { class: "mar-be-template-body" }, [childTree])],
    );
  };

  const renderBreak = (env: DrawEnv, block: MarBlock): RenderElement => {
    const mode = String(block.options.mode ?? "always");
    const effective = mode === "auto" ? env.engine.doc.value.page.break.mode : mode;
    return el(
      "div",
      {
        ...leafAttrs(env, block, `mar-be-break mar-be-break-${effective}`),
        style: `break-after:${effective === "always" ? "page" : effective}`,
      },
      [el("span", { class: "mar-be-break-rule" }), el("span", { class: "mar-be-break-rule" })],
    );
  };

  return {
    template: ({ env, block, children }) => renderTemplate(env, block, children),
    break: ({ env, block }) => renderBreak(env, block),
  };
};
