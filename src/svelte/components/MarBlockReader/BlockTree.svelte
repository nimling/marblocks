<script lang="ts">
  import type { BlockId, MarBlock } from "@/model/types";
  import type { ReaderEngine } from "@/reader/engine";
  import { headingMeta } from "@/render/nodeProps";
  import BlockNode from "./BlockNode.svelte";
  import { readerContext } from "./reader";

  const { ids, nested }: { ids: BlockId[]; nested?: ReaderEngine } = $props();

  const ctx = readerContext();

  const blocks = $derived(
    ids.map((id) => (nested?.doc.value ?? ctx.doc).blocks[id]).filter((block): block is MarBlock => block !== undefined),
  );
  const meta = $derived(headingMeta(nested?.numbering.value ?? ctx.numbering, blocks));
</script>

{#each blocks as block (block.id)}
  {#if !meta.hidden.has(block.id)}
    <BlockNode {block} headingNumber={meta.numbers.get(block.id)} />
  {/if}
{/each}
