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

<style>
  .mar-be-toggle {
    margin: 0.25em 0;
    border-radius: 8px;
  }

  .mar-be-toggle-bg {
    background: color-mix(in srgb, var(--mar-surface-200) 45%, transparent);
    padding: 0.375em 0.625em;
  }

  .mar-be-toggle-head {
    display: flex;
    align-items: center;
    gap: 0.375em;
  }

  .mar-be-toggle-summary-text {
    flex: 1;
    min-width: 0;
    font-size: 0.9375em;
    font-weight: 600;
    color: var(--mar-text-color);
    padding: 0.1333em 0;
  }

  .mar-be-toggle-inner {
    padding: 0.25em 0 0.25em 1.625em;
  }
</style>
