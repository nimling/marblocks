import { svelteStory } from '@nimtech/nimpress/story'

// story: Table
export default svelteStory({
  name: "Table",
  props: {
    value: "# Tables\n\nHover a border for the row and column controls. Click anywhere in a cell to type.\n\n| Name | Role | Team |\n| --- | --- | --- |\n| Ada | Engineer | Platform |\n| Grace | Designer | Web |\n|  |  |  |\n",
    contentType: "markdown"
  }
})
