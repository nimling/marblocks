import type { MarBlockSvelteViews } from "../types";

/** The Svelte views of the containers plugin, loaded by the Svelte entries with `loadBlockViews`. */
export const containersSvelteViews: MarBlockSvelteViews = {
  name: "containers",
  views: {
    callout: () => import("./svelte/CalloutView.svelte"),
    toggle: () => import("./svelte/ToggleView.svelte"),
    section: () => import("./svelte/SectionView.svelte"),
    feature: () => import("./svelte/FeatureView.svelte"),
    actions: () => import("./svelte/ActionsView.svelte"),
    tabs: () => import("./svelte/TabsView.svelte"),
    codeGroup: () => import("./svelte/CodeGroupView.svelte"),
    component: () => import("./svelte/ComponentView.svelte"),
  },
};

export default containersSvelteViews;
