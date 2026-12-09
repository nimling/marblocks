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
