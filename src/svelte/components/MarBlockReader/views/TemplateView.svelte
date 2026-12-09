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
