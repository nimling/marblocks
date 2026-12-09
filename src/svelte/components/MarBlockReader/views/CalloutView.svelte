<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";
  import type { IconType } from "@/types/icon.types";
  import BlockIcon from "../BlockIcon.svelte";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();

  const variant = $derived(String(block.options.variant ?? "info"));
  const icon = $derived((block.options.icon ?? "info") as IconType);
  const fallback = $derived(variant.charAt(0).toUpperCase() + variant.slice(1));
  const title = $derived(block.options.title == null ? fallback : String(block.options.title));
  const collapsible = $derived(block.options.collapsible === true);
  const inline = $derived(String(block.options.inline ?? ""));
  const classes = $derived([
    "mar-callout",
    `mar-callout-${variant}`,
    { "mar-callout-collapsible": collapsible, [`mar-callout-inline mar-callout-inline-${inline}`]: !!inline },
  ]);
</script>

{#if collapsible}
  <details data-block-id={block.id} data-node-view-wrapper="" class={classes} open={block.options.open === true}>
    <summary class="mar-callout-title">{title || fallback}</summary>
    <div data-node-view-content="" class="mar-callout-content">{@render children?.()}</div>
  </details>
{:else}
  <div data-block-id={block.id} data-node-view-wrapper="" class={classes}>
    <div class="mar-callout-icon" contenteditable="false">
      <BlockIcon {icon} />
    </div>
    <div class="mar-callout-content">
      {#if title}
        <div class="mar-callout-title" contenteditable="false">{title}</div>
      {/if}
      <div data-node-view-content="">{@render children?.()}</div>
    </div>
  </div>
{/if}
