<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();
</script>

<div data-block-id={block.id} data-node-view-wrapper="" data-type="component" class="mar-be-component">
  <div class="mar-be-component-label">
    <span class="mar-be-component-kind">Component</span>
    <span class="mar-be-component-name">{String(block.options.component ?? "")}</span>
  </div>
  <div data-node-view-content="" class="mar-be-component-body">{@render children?.()}</div>
</div>
