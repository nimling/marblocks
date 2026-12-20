<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();

  const icon = $derived(String(block.options.icon ?? ""));
  const title = $derived(String(block.options.title ?? ""));
  const link = $derived(String(block.options.link ?? ""));
  const svg = $derived(/\.svg(?:\?.*)?$/i.test(icon));
  const image = $derived(/^(?:(?:https?:)?\/\/|\.{0,2}\/)|\.(?:png|jpe?g|webp|gif|avif)(?:\?.*)?$/i.test(icon));
</script>

<div data-block-id={block.id} data-node-view-wrapper="" data-type="feature" class="mar-be-feature">
  {#if svg}
    <span
      class="mar-be-feature-icon mar-be-feature-icon-svg"
      style={`-webkit-mask-image:url('${icon}');mask-image:url('${icon}')`}
    ></span>
  {:else if image}
    <img class="mar-be-feature-icon" src={icon} alt="" />
  {:else if icon}
    <span class="mar-be-feature-icon mar-be-feature-icon-text">{icon}</span>
  {/if}
  <div class="mar-be-feature-content">
    {#if title}
      <h3 class="mar-be-feature-title">
        {#if link}<a href={link}>{title}</a>{:else}{title}{/if}
      </h3>
    {/if}
    <div data-node-view-content="" class="mar-be-feature-body">{@render children?.()}</div>
  </div>
</div>
