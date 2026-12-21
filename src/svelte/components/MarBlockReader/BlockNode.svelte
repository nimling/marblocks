<script lang="ts">
  import type { Component } from "svelte";
  import type { MarBlock } from "@/model/types";
  import { contentShapeOf, isTextKind } from "@/model/schema";
  import { childIds } from "@/model/tree";
  import { deltaText } from "@/model/delta";
  import { portal } from "../../utils/portal";
  import type { BlockViewKit } from "./kit";
  import { blockAttrs, blockTag, readsAsLink, readonlyDisplayOf } from "@/render/nodeProps";
  import { blockReadAs, readerDrawsKind } from "@/plugins";
  import { drawBlockNode } from "@/reader/draw";
  import { mediaFraming } from "@/render/mediaFrame";
  import type { IconType } from "@/types/icon.types";
  import BlockIcon from "./BlockIcon.svelte";
  import BlockText from "./BlockText.svelte";
  import BlockTree from "./BlockTree.svelte";
  import ReaderNode from "./ReaderNode.svelte";
  import { readerContext } from "./reader";
  import { hasBlockView, loadBlockView, loadedBlockView, resolveBlockPart } from "./views";

  const { block, headingNumber }: { block: MarBlock; headingNumber?: string } = $props();

  const ctx = readerContext();

  const Checkbox = resolveBlockPart("checkbox")?.component;

  const kit: BlockViewKit = { ctx, BlockIcon, BlockTree, portal, childIds, deltaText, contentShapeOf, mediaFraming };

  const shape = $derived(contentShapeOf(block));
  const text = $derived(isTextKind(block.kind));
  const leaf = $derived(shape === "none" || (shape === "delta" && !text));
  const linkDisplay = $derived(readonlyDisplayOf(block, ctx.readonlyDisplay));
  const readonlyLink = $derived(leaf && readsAsLink(block.kind) && linkDisplay !== "block");
  const link = $derived(blockReadAs(block.kind)?.meta(block) ?? { icon: "file", label: "", href: "" });
  const drawn = $derived(
    leaf && (readsAsLink(block.kind) || block.kind === "guarded" || readerDrawsKind(block.kind, ctx.engine.config))
      ? drawBlockNode(ctx.engine, block, { active: 0, setActive: () => {}, hasView: () => false })
      : null,
  );
  const attrs = $derived(blockAttrs(block, "mar-block-edit-block"));

  let View = $state<Component<any> | undefined>(loadedBlockView(block.kind));

  $effect(() => {
    const kind = block.kind;
    if (readonlyLink || !hasBlockView(kind)) {
      View = undefined;
      return;
    }
    View = loadedBlockView(kind);
    if (View) return;
    let live = true;
    void loadBlockView(kind).then((view) => {
      if (live) View = view;
    });
    return () => {
      live = false;
    };
  });

  const toggleHeading = () => ctx.update(block.id, { collapsed: !block.options.collapsed });
</script>

{#snippet content()}
  {#if text}
    <BlockText {block} />
  {:else}
    <BlockTree ids={childIds(block)} />
  {/if}
{/snippet}

{#if readonlyLink}
  {#if linkDisplay === "hidden"}
    <span data-block-id={block.id} style="display:none"></span>
  {:else}
    <div data-block-id={block.id} class="mar-be-readonly" contenteditable="false">
      {#if linkDisplay === "icon" || !link.href}
        <span class="mar-be-readonly-link mar-be-readonly-plain">
          <BlockIcon icon={link.icon as IconType} class="mar-block-reader-link-icon" />
          <span>{link.label}</span>
        </span>
      {:else}
        <a class="mar-be-readonly-link" href={link.href} target="_blank" rel="noopener">
          <BlockIcon icon={link.icon as IconType} class="mar-block-reader-link-icon" />
          <span>{link.label}</span>
        </a>
      {/if}
    </div>
  {/if}
{:else if View}
  <View {block} {kit} children={leaf ? undefined : content} />
{:else if hasBlockView(block.kind)}
  <div data-block-id={block.id} class="mar-block-edit-block"></div>
{:else if drawn}
  <ReaderNode node={drawn} />
{:else if leaf}
  <svelte:element this={blockTag(block)} {...attrs} contenteditable="false"></svelte:element>
{:else if block.kind === "heading"}
  <div class="mar-heading-wrap">
    <BlockText {block} {headingNumber} />
    <button
      type="button"
      contenteditable="false"
      class={["mar-heading-toggle", block.options.collapsed ? "mar-heading-toggle-collapsed" : ""]}
      onmousedown={(e) => e.preventDefault()}
      onclick={toggleHeading}
    >
      <BlockIcon icon="chevron-down" class="mar-block-reader-heading-icon" />
    </button>
  </div>
{:else if text}
  <BlockText {block} />
{:else if block.kind === "taskItem"}
  <li {...attrs} data-checked={block.options.checked === true ? "true" : "false"}>
    {#if Checkbox}
      <Checkbox value={block.options.checked === true} disabled class="mar-task-check" />
    {:else}
      <input type="checkbox" checked={block.options.checked === true} disabled class="mar-task-check" />
    {/if}
    <div class="mar-task-content"><BlockTree ids={childIds(block)} /></div>
  </li>
{:else}
  <svelte:element this={blockTag(block)} {...attrs}><BlockTree ids={childIds(block)} /></svelte:element>
{/if}

<style>
  :global(.mar-block-reader-link-icon) {
    font-size: var(--mar-text-link-icon, 1.1429em);
  }

  :global(.mar-block-reader-heading-icon) {
    font-size: var(--mar-text-heading-icon, 1.2em);
  }
</style>
