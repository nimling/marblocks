import { svelteStory } from '@nimtech/nimpress/story'
import { loadBlockPlugins, loadBlockViews, loadFormats } from '@nimling/marblocks/svelte'
import { allBlockPlugins } from '@nimling/marblocks/plugins/all'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins(allBlockPlugins)
await loadBlockViews([
  () => import('@nimling/marblocks/plugins/containers/svelte'),
  () => import('@nimling/marblocks/plugins/media/svelte'),
  () => import('@nimling/marblocks/plugins/data/svelte'),
  () => import('@nimling/marblocks/plugins/inputs/svelte'),
  () => import('@nimling/marblocks/plugins/document/svelte'),
])

// story: Menus
export default svelteStory({
  name: "Menus",
  props: {
    value: "# Menus\n\nType `/` on an empty line for the slash menu. Hover a block and press its handle for the block menu. The arrow keys, Enter and Escape drive both.\n\nA paragraph to hover.\n\nAnother paragraph.\n",
    contentType: "markdown"
  }
})
