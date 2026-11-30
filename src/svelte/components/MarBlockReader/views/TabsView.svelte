<script lang="ts">
  import type { MarBlock } from "@/model/types";
  import { childIds } from "@/model/tree";
  import BlockTree from "../BlockTree.svelte";
  import { readerContext } from "../reader";

  const { block }: { block: MarBlock } = $props();

  const ctx = readerContext();

  const tabs = $derived(
    childIds(block)
      .map((id) => ctx.doc.blocks[id])
      .filter((tab): tab is MarBlock => tab !== undefined),
  );

  let active = $state(0);

  const current = $derived(Math.min(active, Math.max(0, tabs.length - 1)));
</script>

<div data-block-id={block.id} data-node-view-wrapper="" data-type="tabs" class="mar-be-tabs">
  <div class="mar-be-tabs-bar" role="tablist">
    {#each tabs as tab, i (tab.id)}
      <button
        type="button"
        role="tab"
        aria-selected={i === current}
        class={["mar-be-tabs-tab", { "mar-be-tabs-tab-active": i === current }]}
        onclick={() => (active = i)}
      >
        {String(tab.options.label ?? "")}
      </button>
    {/each}
  </div>
  {#each tabs as tab, i (tab.id)}
    <div data-block-id={tab.id} data-type="tab" role="tabpanel" class="mar-be-tabs-panel" hidden={i !== current}>
      <BlockTree ids={childIds(tab)} />
    </div>
  {/each}
</div>
