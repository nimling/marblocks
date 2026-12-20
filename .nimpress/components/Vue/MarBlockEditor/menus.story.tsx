import { vueStory } from '@nimtech/nimpress/story'
import { loadBlockPlugins, loadFormats } from '@nimling/marblocks'
import { allBlockPlugins } from '@nimling/marblocks/plugins/all'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins(allBlockPlugins)

// story: Menus
export default vueStory({
  name: "Menus",
  props: {
    modelValue: "# Menus\n\nType `/` on an empty line for the slash menu. Hover a block and press its handle for the block menu. The arrow keys, Enter and Escape drive both.\n\nA paragraph to hover.\n\nAnother paragraph.\n",
    contentType: "markdown"
  }
})
