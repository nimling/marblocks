<script lang="ts">
  import type { BlockViewKit } from "@/svelte/components/MarBlockReader/kit";
  import type { MarBlock, PageBreakMode } from "@/model/types";

  const { block, kit }: { block: MarBlock; kit: BlockViewKit } = $props();
  const ctx = $derived(kit.ctx);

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
