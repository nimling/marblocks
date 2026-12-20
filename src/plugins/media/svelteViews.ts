import type { MarBlockSvelteViews } from "../types";

/** The Svelte views of the media plugin, loaded by the Svelte entries with `loadBlockViews`. */
export const mediaSvelteViews: MarBlockSvelteViews = {
  name: "media",
  views: {
    imageGrid: () => import("./svelte/ImageGridView.svelte"),
    meetingNotes: () => import("./svelte/RecorderView.svelte"),
  },
};

export default mediaSvelteViews;
