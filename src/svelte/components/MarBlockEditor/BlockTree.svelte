<script lang="ts">
  import type { BlockEngine } from "@/engine/BlockEngine";
  import type { BlockId } from "@/model/types";
  import { renderBlockTree } from "@/render/renderNode";
  import BlockNode from "./BlockNode.svelte";

  const { ids, engine }: { ids: BlockId[]; engine: BlockEngine } = $props();
</script>

{#each renderBlockTree(engine, ids) as item (item.block.id)}<BlockNode block={item.block} {engine} headingNumber={item.headingNumber} />{/each}
