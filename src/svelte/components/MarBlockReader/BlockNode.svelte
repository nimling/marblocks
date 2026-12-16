<script lang="ts">
  import type { Component } from "svelte";
  import type { MarBlock } from "@/model/types";
  import { contentShapeOf, isTextKind } from "@/model/schema";
  import { childIds } from "@/model/tree";
  import {
    blockAttrs,
    blockGuard,
    blockTag,
    GUARD_INSIDE_TAGS,
    GUARD_SKIPPED_TAGS,
    READONLY_LINK_TYPES,
    readonlyDisplayOf,
    readonlyMeta,
  } from "@/render/nodeProps";
  import { drawBlockNode } from "@/render/renderNode";
  import type { IconType } from "@/types/icon.types";
  import BlockIcon from "./BlockIcon.svelte";
  import BlockText from "./BlockText.svelte";
  import BlockTree from "./BlockTree.svelte";
  import RenderNode from "../MarBlockEditor/RenderNode.svelte";
  import { readerContext } from "./reader";
  import { hasBlockView, loadBlockView, loadedBlockView, resolveBlockPart } from "./views";

  const { block, headingNumber }: { block: MarBlock; headingNumber?: string } = $props();

  const ctx = readerContext();

  const Checkbox = resolveBlockPart("checkbox")?.component;

  const shape = $derived(contentShapeOf(block));
  const text = $derived(isTextKind(block.kind));
  const leaf = $derived(shape === "none" || (shape === "delta" && !text));
  const linkDisplay = $derived(readonlyDisplayOf(block, ctx.readonlyDisplay));
  const readonlyLink = $derived(leaf && READONLY_LINK_TYPES.has(block.kind) && linkDisplay !== "block");
  const link = $derived(readonlyMeta(block));
  const drawn = $derived(
    leaf && (READONLY_LINK_TYPES.has(block.kind) || (block.kind === "weather" && !!ctx.resolveWeather))
      ? drawBlockNode(ctx.engine, block, { active: 0, setActive: () => {}, hasView: () => false })
      : null,
  );
  const guard = $derived(blockGuard(block, ctx.guards));

  let View = $state<Component<any> | undefined>(loadedBlockView(block.kind));

  const element = $derived(
    !readonlyLink && !View && !hasBlockView(block.kind) && !drawn && !leaf && !text && block.kind !== "heading",
  );
  const tag = $derived(blockTag(block));
  const placed = $derived(
    !guard
      ? "none"
      : !element
        ? "around"
        : GUARD_SKIPPED_TAGS.has(tag)
          ? "none"
          : block.kind === "taskItem" || GUARD_INSIDE_TAGS.has(tag)
            ? "inside"
            : "around",
  );
  const attrs = $derived(blockAttrs(block, placed === "inside" ? "mar-block-edit-block mar-be-guarded" : "mar-block-edit-block"));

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

{#snippet mark()}
  {#if guard}
    <span class="mar-be-guard" contenteditable="false" role="img" title={guard.label} aria-label={guard.label} data-guard={guard.id}></span>
  {/if}
{/snippet}

{#snippet node()}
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
  <View {block} children={leaf ? undefined : content} />
{:else if hasBlockView(block.kind)}
  <div data-block-id={block.id} class="mar-block-edit-block"></div>
{:else if drawn}
  <RenderNode node={drawn} engine={ctx.engine} />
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
    {#if placed === "inside"}{@render mark()}{/if}
  </li>
{:else}
  <svelte:element this={tag} {...attrs}><BlockTree ids={childIds(block)} />{#if placed === "inside"}{@render mark()}{/if}</svelte:element>
{/if}
{/snippet}

{#if placed === "around"}
  <div class="mar-be-guarded">{@render node()}{@render mark()}</div>
{:else}
  {@render node()}
{/if}

<style>
  :global(.mar-block-reader-link-icon) {
    font-size: 1.1429em;
  }

  :global(.mar-block-reader-heading-icon) {
    font-size: 1.2em;
  }
</style>
