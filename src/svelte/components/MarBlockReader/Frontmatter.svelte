<script lang="ts">
  import type { FrontmatterEntry } from "@/model/types";
  import { frontmatterRows } from "@/render/frontmatterView";

  const { entries }: { entries: FrontmatterEntry[] } = $props();
</script>

<dl class="mar-frontmatter">
  {#each frontmatterRows(entries) as row (row.key)}
    <div class="mar-frontmatter-row" data-kind={row.kind}>
      <dt class="mar-frontmatter-key">{row.key}</dt>
      <dd class="mar-frontmatter-value">
        {#if row.kind === "list"}
          {#each row.items as item (item)}<span class="mar-frontmatter-item">{item}</span>{/each}
        {:else}
          {row.text}
        {/if}
      </dd>
    </div>
  {/each}
</dl>
