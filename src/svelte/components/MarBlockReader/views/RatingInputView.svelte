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

<style>
  .mar-be-input {
    margin: 0.5em 0;
    display: flex;
    flex-direction: column;
    gap: 0.375em;
  }

  .mar-be-input-head {
    display: flex;
    align-items: center;
    gap: 0.5em;
  }

  .mar-be-input-label {
    flex: 1;
    min-width: 0;
    font-size: 0.9375em;
    font-weight: 600;
    color: var(--mar-text-color);
  }

  .mar-be-input-required {
    color: var(--mar-danger-color);
    margin-left: 0.1333em;
  }

  .mar-be-input-freeze {
    opacity: 0.7;
    pointer-events: none;
  }

  .mar-slider {
    display: flex;
    outline: none;
  }

  .mar-slider-horizontal {
    width: 100%;
    align-items: center;
    padding: 0.375em 0;
  }

  .mar-slider-track {
    position: relative;
    width: 100%;
    height: 0.75em;
    display: flex;
    align-items: center;
  }

  .mar-slider-rail {
    position: absolute;
    left: 0;
    right: 0;
    height: 0.1875em;
    background: var(--mar-surface-300);
    border-radius: 9999px;
  }

  .mar-slider-fill {
    position: absolute;
    left: 0;
    height: 0.1875em;
    background: var(--mar-primary-color);
    border-radius: 9999px;
  }

  .mar-slider-tick {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    background: var(--mar-surface-0);
    border: 1px solid var(--mar-surface-400);
    border-radius: 9999px;
    width: 0.375em;
    height: 0.375em;
  }

  .mar-slider-handle {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    width: 0.75em;
    height: 0.75em;
    background: var(--mar-surface-0);
    border: 2px solid var(--mar-primary-color);
    border-radius: 9999px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  }

  .mar-slider-value {
    flex-shrink: 0;
    align-self: center;
    padding: 0.0909em 0.5455em;
    border-radius: 9999px;
    background: var(--mar-surface-200);
    font-size: var(--mar-text-2xs);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--mar-text-color);
    margin-right: 0.7273em;
    white-space: nowrap;
  }
</style>
