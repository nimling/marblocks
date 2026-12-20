import type { MarBlockSvelteViews } from "../types";

/** The Svelte views of the inputs plugin, loaded by the Svelte entries with `loadBlockViews`. */
export const inputsSvelteViews: MarBlockSvelteViews = {
  name: "inputs",
  views: {
    ratingInput: () => import("./svelte/RatingInputView.svelte"),
  },
};

export default inputsSvelteViews;
