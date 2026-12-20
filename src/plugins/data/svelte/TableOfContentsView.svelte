<script lang="ts">
  import { untrack } from "svelte";
  import type { BlockViewKit } from "@/svelte/components/MarBlockReader/kit";
  import type { BlockId, MarBlock, MarDocument } from "@/model/types";

  interface TocEntry {
    id: string;
    level: number;
    text: string;
    number: string;
  }

  const { block, kit }: { block: MarBlock; kit: BlockViewKit } = $props();
  const ctx = $derived(kit.ctx);
  const portal = untrack(() => kit.portal);
  const childIds = $derived(kit.childIds);
  const deltaText = $derived(kit.deltaText);

  const showTitle = $derived(block.options.showTitle !== false);
  const bare = $derived(!!block.options.bare);
  const autoWidth = $derived(!!block.options.autoWidth);
  const fontScale = $derived(Number(block.options.fontScale) || 1);
  const placement = $derived(String(block.options.placement ?? "inline"));
  const side = $derived(placement !== "inline");

  const COMPACT_BELOW_REM = 52;
  let compact = $state(false);
  let wrapper = $state<HTMLElement>();
  let frame = $state<HTMLElement | null>(null);

  $effect(() => {
    frame = wrapper?.closest<HTMLElement>(".mar-block-editor") ?? null;
    if (!frame || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      compact = (entry?.contentRect.width ?? 0) < COMPACT_BELOW_REM * rem;
    });
    observer.observe(frame);
    return () => observer.disconnect();
  });

  const headingText = (heading: MarBlock): string =>
    (Array.isArray(heading.content) ? deltaText(heading.content) : "") || "Untitled";

  const collect = (doc: MarDocument, ids: BlockId[], out: { id: string; level: number; text: string }[]): void => {
    for (const id of ids) {
      const found = doc.blocks[id];
      if (!found) continue;
      if (found.kind === "heading") {
        out.push({ id: found.id, level: Number(found.options.level) || 1, text: headingText(found) });
      }
      collect(doc, childIds(found), out);
    }
  };

  const entries = $derived.by<TocEntry[]>(() => {
    const found: { id: string; level: number; text: string }[] = [];
    collect(ctx.doc, ctx.doc.root, found);
    const start = found.length ? Math.min(...found.map((f) => f.level)) : 1;
    const counters = [0, 0, 0, 0, 0, 0, 0];
    return found.map((f) => {
      counters[f.level] = (counters[f.level] ?? 0) + 1;
      for (let l = f.level + 1; l <= 6; l += 1) counters[l] = 0;
      const parts: number[] = [];
      for (let l = start; l <= f.level; l += 1) parts.push(counters[l] ?? 0);
      return { ...f, number: parts.join(".") };
    });
  });

  const minLevel = $derived(entries.length ? Math.min(...entries.map((e) => e.level)) : 1);

  const goTo = (entry: TocEntry): void => {
    document.querySelector(`[data-block-id="${entry.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
</script>

{#snippet toc()}
  <nav class={["mar-toc", { "mar-toc-bare": bare, "mar-toc-auto": autoWidth && !side }]} style:--mar-toc-scale={fontScale}>
    {#if showTitle}
      <div class="mar-toc-title">Table of contents</div>
    {/if}
    {#if !entries.length}
      <div class="mar-toc-empty">No headings yet</div>
    {/if}
    {#each entries as entry (entry.id)}
      <button
        type="button"
        class="mar-toc-item"
        title={entry.text}
        style:--mar-toc-depth={entry.level - minLevel}
        onclick={() => goTo(entry)}
      >
        <span class="mar-toc-mark"></span>
        <span class="mar-toc-number">{entry.number}</span>
        <span class="mar-toc-text">{entry.text}</span>
      </button>
    {/each}
  </nav>
{/snippet}

<div bind:this={wrapper} data-block-id={block.id} data-node-view-wrapper="" class={{ "mar-toc-anchor": side }} contenteditable="false">
  {#if side && frame}
    <div
      use:portal={frame}
      class={["mar-toc-side", `mar-toc-side-${placement}`, { "mar-toc-side-compact": compact }]}
      contenteditable="false"
    >
      {@render toc()}
    </div>
  {:else}
    <div class="mar-toc-flow" contenteditable="false">
      {@render toc()}
    </div>
  {/if}
</div>
