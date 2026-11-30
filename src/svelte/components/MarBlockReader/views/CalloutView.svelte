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

<style>
  .mar-callout {
    display: flex;
    gap: 0.625em;
    padding: 0.625em 0.75em;
    margin: 0.375em 0;
    border-radius: 8px;
    background: var(--mar-surface-100);
    --mar-callout-color: var(--mar-surface-600);
  }

  .mar-callout-icon {
    flex-shrink: 0;
    display: flex;
    align-items: flex-start;
    line-height: 1.5;
    color: var(--mar-callout-color);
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

  .mar-callout-title {
    display: inline-flex;
    align-items: center;
    gap: 0.375em;
    margin: 0 0 0.5em;
    padding: 0.1875em 0.625em;
    border: 1px solid color-mix(in srgb, currentColor 40%, transparent);
    border-radius: 999px;
    background: color-mix(in srgb, currentColor 14%, transparent);
    font-size: 0.6875em;
    font-weight: 700;
    letter-spacing: 0.1em;
    line-height: 1.2;
    text-transform: uppercase;
    color: var(--mar-callout-color);
  }

  .mar-callout-collapsible {
    display: block;
    padding: 0;
  }

  .mar-callout-collapsible > .mar-callout-title {
    display: flex;
    width: fit-content;
    margin: 0.5em 0.75em;
    cursor: pointer;
    list-style: none;
    user-select: none;
  }

  .mar-callout-collapsible > .mar-callout-title::-webkit-details-marker {
    display: none;
  }

  .mar-callout-collapsible > .mar-callout-title::after {
    content: "›";
    transition: transform 150ms ease;
  }

  .mar-callout-collapsible[open] > .mar-callout-title::after {
    transform: rotate(90deg);
  }

  .mar-callout-collapsible > .mar-callout-content {
    padding: 0 0.75em 0.625em;
  }

  .mar-callout-inline {
    width: 40%;
    margin-top: 0;
  }

  .mar-callout-inline-start {
    float: left;
    margin-right: 1em;
  }

  .mar-callout-inline-end {
    float: right;
    margin-left: 1em;
  }

  .mar-callout-info {
    background: color-mix(in srgb, var(--mar-primary-color), transparent 90%);
    --mar-callout-color: var(--mar-primary-color);
  }

  .mar-callout-success,
  .mar-callout-check {
    background: color-mix(in srgb, var(--mar-green-500), transparent 88%);
    --mar-callout-color: var(--mar-green-600);
  }

  .mar-callout-warn,
  .mar-callout-question {
    background: color-mix(in srgb, var(--mar-yellow-500), transparent 85%);
    --mar-callout-color: var(--mar-yellow-600);
  }

  .mar-callout-warning {
    background: color-mix(in srgb, var(--mar-amber-500), transparent 85%);
    --mar-callout-color: var(--mar-amber-600);
  }

  .mar-callout-danger,
  .mar-callout-failure {
    background: color-mix(in srgb, var(--mar-red-500), transparent 90%);
    --mar-callout-color: var(--mar-red-600);
  }

  .mar-callout-tip {
    background: color-mix(in srgb, var(--mar-orange-500), transparent 88%);
    --mar-callout-color: var(--mar-orange-600);
  }

  .mar-callout-note {
    background: color-mix(in srgb, var(--mar-blue-500), transparent 90%);
    --mar-callout-color: var(--mar-blue-600);
  }

  .mar-callout-abstract {
    background: color-mix(in srgb, var(--mar-teal-500), transparent 88%);
    --mar-callout-color: var(--mar-teal-500);
  }

  .mar-callout-bug,
  .mar-callout-example {
    background: color-mix(in srgb, var(--mar-purple-500), transparent 90%);
    --mar-callout-color: var(--mar-purple-600);
  }

  .mar-callout-neutral,
  .mar-callout-quote {
    background: var(--mar-surface-100);
    --mar-callout-color: var(--mar-surface-600);
  }
</style>
