<script lang="ts">
  import type { MarBlock } from "@/model/types";

  const { block }: { block: MarBlock } = $props();

  const transcript = $derived(String(block.options.transcript ?? ""));
</script>

<div data-block-id={block.id} class="mar-be-rec-readonly" contenteditable="false">
  <div class="mar-be-rec-readonly-title">Transcript</div>
  {#if transcript}
    <div class="mar-be-rec-readonly-text">{transcript}</div>
  {/if}
</div>

<style>
  .mar-be-rec-readonly {
    display: block;
    margin: 0.75em 0;
  }

  .mar-be-rec-readonly-title {
    font-weight: 600;
    font-size: 0.9375em;
    color: var(--mar-text-color);
    margin-bottom: 0.2667em;
  }

  .mar-be-rec-readonly-text {
    font-size: 0.8125em;
    line-height: 1.5;
    color: var(--mar-text-color);
    white-space: pre-wrap;
  }
</style>
