import { svelteStory } from '@nimtech/nimpress/story'
import { MarBlockReader, loadBlockPlugins, loadBlockViews, loadFormats } from '@nimling/marblocks/svelte/reader'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins([() => import('@nimling/marblocks/plugins/containers')])
await loadBlockViews([() => import('@nimling/marblocks/plugins/containers/svelte')])

// story: Reader entry
export default svelteStory({
  name: "Reader entry",
  component: MarBlockReader,
  props: {
    value: "# Reader entry\n\nThis page is drawn from `@nimling/marblocks/svelte/reader`, which reaches no editor module.\n\n::: tip No editor code\nThe reader has its own engine, drawing and stylesheet.\n:::\n",
    contentType: "markdown"
  }
})
