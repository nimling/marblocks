<script lang="ts">
  import type { MarBlock } from "@/model/types";

  const { block }: { block: MarBlock } = $props();

  const label = $derived(String(block.options.label ?? ""));
  const max = $derived(Math.min(10, Math.max(2, Number(block.options.max) || 5)));
  const required = $derived(block.options.required === true);
  const ticks = $derived(Array.from({ length: max }, (_, i) => (i / (max - 1)) * 100));
</script>

<div data-block-id={block.id} class="mar-be-input" contenteditable="false">
  <div class="mar-be-input-head">
    <span class="mar-be-input-label">
      {label}{#if required}<span class="mar-be-input-required">*</span>{/if}
    </span>
  </div>
  <div class="mar-be-input-freeze">
    <div
      class="mar-slider mar-slider-horizontal"
      role="slider"
      aria-valuemin={1}
      aria-valuemax={max}
      aria-valuenow={1}
      aria-disabled="false"
      tabindex="-1"
    >
      <span class="mar-slider-value">1</span>
      <div class="mar-slider-track">
        <div class="mar-slider-rail"></div>
        <div class="mar-slider-fill" style:width="0%"></div>
        {#each ticks as tick (tick)}
          <div class="mar-slider-tick" style:left="{tick}%"></div>
        {/each}
        <div class="mar-slider-handle" style:left="0%"></div>
      </div>
    </div>
  </div>
</div>
