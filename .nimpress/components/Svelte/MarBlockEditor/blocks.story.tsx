import { svelteStory } from '@nimtech/nimpress/story'
import { loadBlockPlugins, loadBlockViews, loadFormats } from '@nimling/marblocks/svelte'

await loadFormats([() => import('@nimling/marblocks/formats/markdown')])
await loadBlockPlugins([() => import('@nimling/marblocks/plugins/containers')])
await loadBlockViews([() => import('@nimling/marblocks/plugins/containers/svelte')])

// story: Blocks
export default svelteStory({
  name: "Blocks",
  props: {
    value: "# Every block\n\nA paragraph with **bold**, *italic*, `code` and a [link](https://nim.io).\n\n## Lists\n\n- A bullet\n  - A nested bullet\n\n1. A numbered step\n2. The next step\n\n- [x] A finished task\n- [ ] An open task\n\n## Quote and code\n\n> A block quote.\n\n```ts\nconst answer = 42;\n```\n\n```mermaid\nflowchart LR\n  A --> B\n```\n\n## Callouts\n\n::: tip A tip\nShort advice.\n:::\n\n::: warning Careful\nSomething to watch.\n:::\n\n::: details More\nFolded content.\n:::\n\n## Table\n\n| Name | Value |\n| --- | --- |\n| one | 1 |\n| two | 2 |\n\n---\n\n![A picture](https://picsum.photos/seed/marblocks/640/360)\n",
    contentType: "markdown"
  }
})
