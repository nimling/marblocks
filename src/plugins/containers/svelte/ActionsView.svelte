<script lang="ts">
  import type { MarBlock } from "@/model/types";

  const { block }: { block: MarBlock } = $props();

  const items = $derived(
    Array.isArray(block.options.items) ? (block.options.items as Record<string, unknown>[]) : [],
  );
  const align = $derived(String(block.options.align ?? "") || undefined);
</script>

<div data-block-id={block.id} data-node-view-wrapper="" data-type="actions" data-align={align} class="mar-be-actions">
  {#each items as item, i (i)}
    <a class={["mar-be-action", `mar-be-action-${String(item.variant ?? "primary")}`]} href={String(item.link ?? "")}>
      {String(item.text ?? "")}
    </a>
  {/each}
</div>
