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
