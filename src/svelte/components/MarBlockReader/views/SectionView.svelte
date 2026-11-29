<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();

  const blockLocked = $derived(block.edit === "lockBlock" || block.edit === "locked");
  const heading = $derived(String(block.options.heading ?? ""));
</script>

<div
  data-block-id={block.id}
  data-node-view-wrapper=""
  class={["mar-be-section", { "mar-be-section-locked": blockLocked }]}
>
  <div class="mar-be-section-head" contenteditable="false">
    <span class="mar-be-section-heading">{heading}</span>
  </div>
  <div data-node-view-content="" class="mar-be-section-body">{@render children?.()}</div>
</div>

<style>
  .mar-be-section {
    margin: 0.75em 0;
  }

  .mar-be-section-head {
    display: flex;
    align-items: center;
    margin-bottom: 0.25em;
    padding-bottom: 0.25em;
    border-bottom: 1px solid var(--mar-surface-200);
  }

  .mar-be-section-heading {
    flex: 1;
    min-width: 0;
    font-family: inherit;
    font-size: 1.125em;
    font-weight: 700;
    color: var(--mar-text-color);
    padding: 0.1111em 0;
  }

  .mar-be-section-locked .mar-be-section-heading {
    user-select: none;
  }

  .mar-be-section-body {
    padding-left: 0.125em;
  }

  .mar-be-section-body :global(p) {
    margin: 0.25em 0;
  }
</style>
