<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";
  import type { BlockViewKit } from "@/svelte/components/MarBlockReader/kit";
  import { gridImage } from "../images";

  const { block, children, kit }: { block: MarBlock; children?: Snippet; kit: BlockViewKit } = $props();

  const o = $derived(block.options);
  const columns = $derived(Math.min(6, Math.max(1, Number(o.columns) || 3)));
  const rows = $derived(Math.min(6, Math.max(1, Number(o.rows) || 2)));
  const gap = $derived(Math.max(0, Number(o.gap) || 0));
  const radius = $derived(Math.max(0, Number(o.radius) || 0));
  const showTitle = $derived(o.showTitle !== false);
  const titleSize = $derived(String(o.titleSize ?? "md"));
  const framing = $derived(kit.mediaFraming(o, o.frame, true));
  const images = $derived(Array.isArray(o.images) ? o.images.map(gridImage) : []);
  const cells = $derived(
    Array.from({ length: columns * rows }, (_, index) => {
      const image = images[index] ?? { src: "" };
      return { src: image.src, style: kit.mediaFraming(o, image.frame ?? o.frame, true).media };
    }),
  );
</script>

<div data-block-id={block.id} data-node-view-wrapper="" class={["mar-be-image-grid", framing.sizeClass]}>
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
    {#each cells as cell, index (index)}
      <div
        class={["mar-be-image-grid-cell", { "mar-be-image-grid-cell-empty": !cell.src }]}
        style={[`border-radius:${radius}px`, framing.box].filter(Boolean).join(";")}
      >
        {#if cell.src}
          <img src={cell.src} alt="" style={cell.style || undefined} />
        {/if}
      </div>
    {/each}
  </div>
</div>
