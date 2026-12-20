import type { MarBlockSvelteViews } from "../types";

/** The Svelte views of the data plugin, loaded by the Svelte entries with `loadBlockViews`. */
export const dataSvelteViews: MarBlockSvelteViews = {
  name: "data",
  views: {
    tableOfContents: () => import("./svelte/TableOfContentsView.svelte"),
    poll: () => import("./svelte/PollView.svelte"),
    countdown: () => import("./svelte/CountdownView.svelte"),
  },
};

export default dataSvelteViews;
