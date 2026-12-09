<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();

  const background = $derived(block.options.background !== false);
  const summary = $derived(String(block.options.summary ?? ""));
</script>

<div
  data-block-id={block.id}
  data-node-view-wrapper=""
  class={["mar-be-toggle", "mar-be-toggle-open", { "mar-be-toggle-bg": background }]}
>
  <div class="mar-be-toggle-head" contenteditable="false">
    <span class="mar-be-toggle-summary-text">{summary}</span>
  </div>
  <div class="mar-be-toggle-body">
    <div class="mar-be-toggle-inner">
      <div data-node-view-content="">{@render children?.()}</div>
    </div>
  </div>
</div>
