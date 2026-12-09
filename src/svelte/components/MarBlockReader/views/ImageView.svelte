<script lang="ts">
  import type { MarBlock } from "@/model/types";

  const { block }: { block: MarBlock } = $props();

  const o = $derived(block.options);
  const src = $derived(String(o.src ?? ""));
  const align = $derived(String(o.align ?? "center"));
  const fit = $derived(o.fit !== false);
  const objectFit = $derived(String(o.objectFit ?? "cover"));
  const height = $derived((o.height as number | null | undefined) ?? null);
  const cropX = $derived(Number(o.cropX ?? 0));
  const cropY = $derived(Number(o.cropY ?? 0));
  const cropScale = $derived(Number(o.cropScale ?? 1));
  const cropped = $derived(cropX !== 0 || cropY !== 0 || cropScale !== 1);
</script>

<div
  data-block-id={block.id}
  data-node-view-wrapper=""
  class={["mar-be-image", `mar-be-image-${align}`]}
  contenteditable="false"
>
  {#if src}
    <div
      class={["mar-be-image-frame", { "mar-be-image-frame-auto": !fit, "mar-be-image-frame-cropped": cropped || height }]}
      style:height={height ? `${height}px` : undefined}
    >
      <img
        {src}
        style:object-fit={objectFit}
        style:transform={`translate(${cropX}px, ${cropY}px) scale(${cropScale})`}
        draggable="false"
        alt={String(o.alt ?? "")}
        title={o.title ? String(o.title) : undefined}
      />
    </div>
  {/if}
</div>
