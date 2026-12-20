import { reactStory } from '@nimtech/nimpress/story'
import { createElement } from 'react'
import { MarBlockReader, loadBlockPlugins, loadFormats } from '@nimling/marblocks/react/reader'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins([() => import('@nimling/marblocks/plugins/containers')])

const value = "# Reader entry\n\nThis page is drawn from `@nimling/marblocks/react/reader`, which reaches no editor module.\n\n::: tip No editor code\nThe reader has its own engine, drawing and stylesheet.\n:::\n"

// story: Reader entry
export default reactStory({
  name: "Reader entry",
  render: () => createElement(MarBlockReader, { value, contentType: "markdown" })
})
