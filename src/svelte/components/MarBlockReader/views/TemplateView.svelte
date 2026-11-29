<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";
  import { contentShapeOf } from "@/model/schema";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();

  const field = $derived(String(block.options.field ?? ""));
  const repeats = $derived(contentShapeOf(block) === "slot");
</script>

<div
  data-block-id={block.id}
  data-node-view-wrapper=""
  class={["mar-be-template", repeats ? "mar-be-template-repeat" : "mar-be-template-leaf"]}
>
  <span class="mar-be-template-ref" contenteditable="false">
    <span class="mar-be-template-open">{repeats ? "{range ." : "{."}</span>
    <span class="mar-be-template-field-text">{field}</span>
    <span class="mar-be-template-close">{"}"}</span>
  </span>
  {#if repeats}
    <div data-node-view-content="" class="mar-be-template-body">{@render children?.()}</div>
  {/if}
</div>

<style>
  .mar-be-template {
    margin: 0.25em 0;
    font-size: 1em;
  }

  .mar-be-template-repeat {
    margin: 0.75em 0;
    padding: 0.5em;
    border: 1px dashed var(--mar-surface-300);
    border-radius: 8px;
    background: var(--mar-surface-50);
  }

  .mar-be-template-ref {
    display: inline-flex;
    align-items: baseline;
    font-family: "JetBrains Mono", ui-monospace, monospace;
    font-size: 0.875em;
    color: var(--mar-primary-700);
    background: var(--mar-primary-50);
    border-radius: 4px;
    padding: 0.125em 0.375em;
    user-select: none;
  }

  .mar-be-template-open,
  .mar-be-template-close {
    color: var(--mar-text-muted-color);
  }

  .mar-be-template-field-text {
    white-space: pre;
  }

  .mar-be-template-body {
    margin-top: 0.5em;
  }

  .mar-be-template-body :global(p) {
    margin: 0.25em 0;
  }
</style>
