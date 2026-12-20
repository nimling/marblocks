import { reactStory } from '@nimtech/nimpress/story'
import { loadBlockPlugins, loadFormats } from '@nimling/marblocks/react'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins([() => import('@nimling/marblocks/plugins/containers')])

// story: Menu from json
export default reactStory({
  name: "Menu from json",
  props: {
    value: "# Menus\n\nType `/` on an empty line for the slash menu. Hover a block and press its handle for the block menu. The arrow keys, Enter and Escape drive both.\n\nA paragraph to hover.\n\nAnother paragraph.\n",
    contentType: "markdown",
    slashCommands: {
      include: ["Text", "Heading 1", "Heading 2", "Bulleted list", "Table", "Callout"],
      exclude: ["Heading 1"],
      add: [{ title: "Warning", kind: "callout", options: { variant: "warn" }, description: "A callout that warns" }]
    },
    blockOptions: { exclude: ["Inherits"] }
  }
})
