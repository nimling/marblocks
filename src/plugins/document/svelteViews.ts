import type { MarBlockSvelteViews } from "../types";

/** The Svelte views of the document plugin, loaded by the Svelte entries with `loadBlockViews`. */
export const documentSvelteViews: MarBlockSvelteViews = {
  name: "document",
  views: {
    template: () => import("./svelte/TemplateView.svelte"),
    break: () => import("./svelte/BreakView.svelte"),
  },
};

export default documentSvelteViews;
