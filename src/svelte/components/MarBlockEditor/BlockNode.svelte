<script lang="ts">
  import type { BlockEngine } from "@/engine/BlockEngine";
  import type { MarBlock } from "@/model/types";
  import { renderBlockNode } from "@/render/renderNode";
  import RenderNode from "./RenderNode.svelte";
  import { hasBlockEditView } from "./views";

  const {
    block,
    engine,
    headingNumber,
  }: { block: MarBlock; engine: BlockEngine; headingNumber?: string } = $props();

  let active = $state(0);

  const node = $derived(
    renderBlockNode(engine, block, {
      headingNumber,
      active,
      setActive: (index) => {
        active = index;
      },
      hasView: hasBlockEditView,
    }),
  );
</script>

<RenderNode {node} {engine} />
