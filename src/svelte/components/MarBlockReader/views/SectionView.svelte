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
