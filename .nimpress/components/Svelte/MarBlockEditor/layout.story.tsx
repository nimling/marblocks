import { svelteStory } from '@nimtech/nimpress/story'
import { loadBlockPlugins, loadFormats } from '@nimling/marblocks/svelte'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins([() => import('@nimling/marblocks/plugins/layout')])

// story: Layout
export default svelteStory({
  name: "Layout",
  props: {
    value: "# Splits\n\nA vertical split puts its panes side by side, and a pane can hold another split.\n\n::::::verticalSplit\n:::splitPane\n## Left\n\nThe left pane holds ordinary blocks.\n:::\n:::::splitPane\n::::horizontalSplit\n:::splitPane\nTop of the right side\n:::\n:::splitPane\nBottom of the right side\n:::\n::::\n:::::\n::::::\n",
    contentType: "markdown"
  }
})
