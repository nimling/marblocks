<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();

  const o = $derived(block.options);
  const columns = $derived(Math.min(6, Math.max(1, Number(o.columns) || 3)));
  const rows = $derived(Math.min(6, Math.max(1, Number(o.rows) || 2)));
  const gap = $derived(Math.max(0, Number(o.gap) || 0));
  const radius = $derived(Math.max(0, Number(o.radius) || 0));
  const showTitle = $derived(o.showTitle !== false);
  const titleSize = $derived(String(o.titleSize ?? "md"));
  const images = $derived(Array.isArray(o.images) ? (o.images as string[]) : []);
  const cells = $derived(Array.from({ length: columns * rows }, (_, index) => images[index] ?? ""));
</script>

<div data-block-id={block.id} data-node-view-wrapper="" class="mar-be-image-grid">
  {#if showTitle}
    <div data-node-view-content="" class={["mar-be-image-grid-title", `mar-be-image-grid-title-${titleSize}`]}>
      {@render children?.()}
    </div>
  {/if}
  <div
    class="mar-be-image-grid-grid"
    contenteditable="false"
    style:grid-template-columns={`repeat(${columns}, 1fr)`}
    style:gap={`${gap}px`}
  >
    {#each cells as image, index (index)}
      <div class={["mar-be-image-grid-cell", { "mar-be-image-grid-cell-empty": !image }]} style:border-radius={`${radius}px`}>
        {#if image}
          <img src={image} alt="" />
        {/if}
      </div>
    {/each}
  </div>
</div>
