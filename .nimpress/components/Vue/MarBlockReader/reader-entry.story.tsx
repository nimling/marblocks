import { vueStory } from '@nimtech/nimpress/story'
import { h } from 'vue'
import { MarBlockReader, loadBlockPlugins, loadFormats } from '@nimling/marblocks/reader'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins([() => import('@nimling/marblocks/plugins/containers')])

const value = "# Reader entry\n\nThis page is drawn from `@nimling/marblocks/reader`, which reaches no editor module.\n\n::: tip No editor code\nThe reader has its own engine, drawing and stylesheet.\n:::\n"

// story: Reader entry
export default vueStory({
  name: "Reader entry",
  render: () => ({ render: () => h(MarBlockReader, { modelValue: value, contentType: "markdown" }) })
})
