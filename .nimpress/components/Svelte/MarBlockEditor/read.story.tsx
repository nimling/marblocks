import { svelteStory } from '@nimtech/nimpress/story'
import { loadBlockPlugins, loadBlockViews, loadFormats } from '@nimling/marblocks/svelte'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins([() => import('@nimling/marblocks/plugins/containers')])
await loadBlockViews([() => import('@nimling/marblocks/plugins/containers/svelte')])

// story: Read
export default svelteStory({
  name: "Read",
  props: {
    value: "# Kessel Run field notes\n\nThe run was completed in **twelve parsecs**, measured along the shortest safe route.\n\n## Route\n\n1. Depart Kessel with a full hold\n2. Skim the Maelstrom on the inner edge\n\n- [x] Recalibrate the navicomputer\n- [ ] File the manifest with the Guild\n\n> Never tell me the odds.\n\n::: tip Before you jump\nCheck the compressor.\n:::\n\n| Leg | Distance |\n| --- | --- |\n| Kessel to Maelstrom | 3 parsecs |\n",
    contentType: "markdown",
    mode: "read"
  }
})
