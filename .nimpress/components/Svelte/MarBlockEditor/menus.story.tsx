import { svelteStory } from '@nimtech/nimpress/story'

// story: Menus
export default svelteStory({
  name: "Menus",
  props: {
    value: "# Menus\n\nType `/` on an empty line for the slash menu. Hover a block and press its handle for the block menu. The arrow keys, Enter and Escape drive both.\n\nA paragraph to hover.\n\nAnother paragraph.\n",
    contentType: "markdown"
  }
})
