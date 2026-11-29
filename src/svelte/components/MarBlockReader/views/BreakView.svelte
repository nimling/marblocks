<script lang="ts">
  import type { MarBlock, PageBreakMode } from "@/model/types";
  import { readerContext } from "../reader";

  const { block }: { block: MarBlock } = $props();

  const ctx = readerContext();

  const mode = $derived((block.options.mode ?? "always") as PageBreakMode);
  const effective = $derived<PageBreakMode>(mode === "auto" ? ctx.doc.page.break.mode : mode);
  const breakAfter = $derived(effective === "always" ? "page" : effective);
</script>

<div
  data-block-id={block.id}
  data-node-view-wrapper=""
  class={["mar-be-break", `mar-be-break-${effective}`]}
  style:break-after={breakAfter}
>
  <span class="mar-be-break-rule"></span>
  <span class="mar-be-break-rule"></span>
</div>

<style>
  .mar-be-break {
    display: flex;
    align-items: center;
    gap: 0.5em;
    margin: 1em 0;
    user-select: none;
  }

  .mar-be-break-rule {
    flex: 1;
    border-top: 1px dashed var(--mar-surface-300);
  }

  .mar-be-break-avoid .mar-be-break-rule {
    border-top-style: dotted;
  }

  @media print {
    .mar-be-break-rule {
      display: none;
    }
  }
</style>
