import type { MarBlock } from "../../model/types";
import type { DrawEnv, DrawKit } from "../../render/blocks";
import type { RenderAttrs, RenderElement } from "../../render/renderTypes";
import type { BlockDraw } from "../types";

/** The drawing of the input kinds: text, choice and rating. */
export const drawInputs = (kit: DrawKit): Record<string, BlockDraw> => {
  const { el, option, leafAttrs } = kit;

  const renderInput = (
    env: DrawEnv,
    block: MarBlock,
    field: RenderElement,
    frozen = env.editing,
  ): RenderElement =>
    el("div", leafAttrs(env, block, "mar-be-input"), [
      el("div", { class: "mar-be-input-head" }, [
        el("span", { class: "mar-be-input-label" }, [
          option(block, "label"),
          block.options.required === true ? el("span", { class: "mar-be-input-required" }, ["*"]) : null,
        ]),
      ]),
      el("div", { class: frozen ? "mar-be-input-freeze" : "mar-be-input-field" }, [field]),
    ]);

  const renderTextInput = (env: DrawEnv, block: MarBlock): RenderElement => {
    const attrs: RenderAttrs = {
      class: "mar-be-input-control",
      name: option(block, "key") || undefined,
      required: block.options.required === true,
      disabled: env.editing || block.options.interactive === false,
    };
    return renderInput(
      env,
      block,
      block.options.multiline === true
        ? el("textarea", { ...attrs, rows: 3 })
        : el("input", { ...attrs, type: "text" }),
    );
  };

  const renderChoiceInput = (env: DrawEnv, block: MarBlock): RenderElement => {
    const choices = Array.isArray(block.options.options) ? (block.options.options as string[]) : [];
    const target = option(block, "target");
    const disabled = env.editing || block.options.interactive === false;
    const name = option(block, "key") || block.id;
    if (target) {
      return renderInput(
      env,
        block,
        el("select", { class: "mar-be-input-control", name, disabled: true }, [
          el("option", {}, [target.charAt(0).toUpperCase() + target.slice(1)]),
        ]),
      );
    }
    return renderInput(
      env,
      block,
      el(
        "div",
        { class: "mar-be-input-choices", role: block.options.multi === true ? "group" : "radiogroup" },
        choices.map((choice, i) =>
          el(
            "label",
            { class: "mar-be-input-choice" },
            [
              el("input", {
                type: block.options.multi === true ? "checkbox" : "radio",
                name,
                value: String(choice),
                disabled,
              }),
              el("span", {}, [String(choice)]),
            ],
            undefined,
            i,
          ),
        ),
      ),
    );
  };

  const renderRatingInput = (env: DrawEnv, block: MarBlock): RenderElement => {
    const max = Math.min(10, Math.max(2, Number(block.options.max) || 5));
    return renderInput(
      env,
      block,
      el(
        "div",
        {
          class: "mar-slider mar-slider-horizontal",
          role: "slider",
          "aria-valuemin": 1,
          "aria-valuemax": max,
          "aria-valuenow": 1,
          "aria-disabled": "false",
        },
        [
          el("span", { class: "mar-slider-value" }, ["1"]),
          el("div", { class: "mar-slider-track" }, [
            el("div", { class: "mar-slider-rail" }),
            el("div", { class: "mar-slider-fill", style: "width:0%" }),
            ...Array.from({ length: max }, (_, i) =>
              el("div", { class: "mar-slider-tick", style: `left:${(i / (max - 1)) * 100}%` }, [], undefined, i),
            ),
            el("div", { class: "mar-slider-handle", style: "left:0%" }, [], undefined, "handle"),
          ]),
        ],
      ),
      true,
    );
  };

  return {
    textInput: ({ env, block }) => renderTextInput(env, block),
    choiceInput: ({ env, block }) => renderChoiceInput(env, block),
    ratingInput: ({ env, block }) => renderRatingInput(env, block),
  };
};
