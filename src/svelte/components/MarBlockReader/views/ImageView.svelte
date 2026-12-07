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

<style>
  .mar-be-image {
    margin: 0.5em 0;
  }

  .mar-be-image-center {
    text-align: center;
  }

  .mar-be-image-left {
    text-align: left;
  }

  .mar-be-image-right {
    text-align: right;
  }

  .mar-be-image-frame {
    position: relative;
    display: inline-block;
    width: 100%;
    max-width: 100%;
    border-radius: 6px;
    overflow: hidden;
    vertical-align: top;
    touch-action: none;
  }

  .mar-be-image-frame-auto {
    width: auto;
  }

  .mar-be-image-frame-cropped {
    background: var(--mar-surface-100);
  }

  .mar-be-image-frame img {
    display: block;
    width: 100%;
    height: 100%;
    transform-origin: center center;
    user-select: none;
  }

  .mar-be-image-frame-auto img {
    width: auto;
    max-width: 100%;
  }
</style>
