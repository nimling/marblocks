<script lang="ts">
  import type { MarBlock } from "@/model/types";
  import { childIds } from "@/model/tree";
  import BlockTree from "../BlockTree.svelte";
  import { readerContext } from "../reader";

  const { block }: { block: MarBlock } = $props();

  const ctx = readerContext();

  const codes = $derived(
    childIds(block)
      .map((id) => ctx.doc.blocks[id])
      .filter((code): code is MarBlock => code !== undefined),
  );

  let active = $state(0);

  const current = $derived(Math.min(active, Math.max(0, codes.length - 1)));
</script>

<div data-block-id={block.id} data-node-view-wrapper="" data-type="code-group" class="mar-be-tabs mar-be-tabs-code">
  <div class="mar-be-tabs-bar" role="tablist">
    {#each codes as code, i (code.id)}
      <button
        type="button"
        role="tab"
        aria-selected={i === current}
        class={["mar-be-tabs-tab", { "mar-be-tabs-tab-active": i === current }]}
        onclick={() => (active = i)}
      >
        {String(code.options.title || code.options.language || "text")}
      </button>
    {/each}
  </div>
  {#each codes as code, i (code.id)}
    <div role="tabpanel" class="mar-be-tabs-panel" hidden={i !== current}>
      <BlockTree ids={[code.id]} />
    </div>
  {/each}
</div>
