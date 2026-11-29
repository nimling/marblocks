<script lang="ts">
  import type { MarBlock } from "@/model/types";

  const { block }: { block: MarBlock } = $props();

  const html = $derived(String(block.options.html ?? ""));
</script>

<div data-block-id={block.id} data-node-view-wrapper="" class="mar-html-block" contenteditable="false">
  <div class="mar-html-block-rendered">{@html html}</div>
</div>

<style>
  .mar-html-block {
    position: relative;
    margin: 0.5em 0;
  }

  .mar-html-block-rendered {
    min-height: 1em;
  }
</style>
