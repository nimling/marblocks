<script lang="ts">
  import type { MarBlock } from "@/model/types";
  import { drawBlockNode } from "@/reader/draw";
  import type { BlockViewKit } from "../kit";
  import ReaderNode from "../ReaderNode.svelte";

  const { block, kit }: { block: MarBlock; kit: BlockViewKit } = $props();

  const drawn = $derived(drawBlockNode(kit.ctx.engine, block, { active: 0, setActive: () => {}, hasView: () => false }));
</script>

<ReaderNode node={drawn} />
