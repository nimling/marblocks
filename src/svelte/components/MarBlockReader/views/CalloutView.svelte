<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";
  import type { IconType } from "@/types/icon.types";
  import BlockIcon from "../BlockIcon.svelte";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();

  const variant = $derived(String(block.options.variant ?? "info"));
  const icon = $derived((block.options.icon ?? "info") as IconType);
</script>

<div data-block-id={block.id} data-node-view-wrapper="" class={["mar-callout", `mar-callout-${variant}`]}>
  <div class="mar-callout-icon" contenteditable="false">
    <BlockIcon {icon} />
  </div>
  <div data-node-view-content="" class="mar-callout-content">{@render children?.()}</div>
</div>

<style>
  .mar-callout {
    display: flex;
    gap: 0.625em;
    padding: 0.625em 0.75em;
    margin: 0.375em 0;
    border-radius: 8px;
    background: var(--mar-surface-100);
  }

  .mar-callout-icon {
    flex-shrink: 0;
    display: flex;
    align-items: flex-start;
    line-height: 1.5;
    color: var(--mar-surface-600);
  }

  .mar-callout-icon :global(.mar-icon) {
    font-size: 1.1429em;
  }

  .mar-callout-content {
    flex: 1;
    min-width: 0;
  }

  .mar-callout-content :global(p) {
    margin: 0;
  }

  .mar-callout-info {
    background: color-mix(in srgb, var(--mar-primary-color), transparent 90%);
  }

  .mar-callout-info .mar-callout-icon {
    color: var(--mar-primary-color);
  }

  .mar-callout-success {
    background: color-mix(in srgb, var(--mar-green-500), transparent 88%);
  }

  .mar-callout-success .mar-callout-icon {
    color: var(--mar-green-600);
  }

  .mar-callout-warn {
    background: color-mix(in srgb, var(--mar-yellow-500), transparent 85%);
  }

  .mar-callout-warn .mar-callout-icon {
    color: var(--mar-yellow-600);
  }

  .mar-callout-danger {
    background: color-mix(in srgb, var(--mar-red-500), transparent 90%);
  }

  .mar-callout-danger .mar-callout-icon {
    color: var(--mar-red-600);
  }

  .mar-callout-neutral {
    background: var(--mar-surface-100);
  }

  .mar-callout-neutral .mar-callout-icon {
    color: var(--mar-surface-600);
  }
</style>
