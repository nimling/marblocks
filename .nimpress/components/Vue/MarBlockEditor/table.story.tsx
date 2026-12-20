import { vueStory } from '@nimtech/nimpress/story'
import { loadFormats } from '@nimling/marblocks'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])

// story: Table
export default vueStory({
  name: "Table",
  props: {
    modelValue: "# Tables\n\nHover a border for the row and column controls. Click anywhere in a cell to type.\n\n| Name | Role | Team |\n| --- | --- | --- |\n| Ada | Engineer | Platform |\n| Grace | Designer | Web |\n|  |  |  |\n",
    contentType: "markdown"
  }
})
