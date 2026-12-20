import { loadBlockViews } from "@/svelte/reader";

/** Registers the Svelte views of every block plugin, as a host that mounts a Svelte reader loads them. */
export const loadAllSvelteViews = (): Promise<void> =>
  loadBlockViews([
    () => import("@/plugins/containers/svelteViews"),
    () => import("@/plugins/media/svelteViews"),
    () => import("@/plugins/data/svelteViews"),
    () => import("@/plugins/inputs/svelteViews"),
    () => import("@/plugins/document/svelteViews"),
  ]);
