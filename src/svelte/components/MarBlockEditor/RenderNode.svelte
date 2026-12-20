<script lang="ts">
  import type { BlockEngine } from "@/engine/BlockEngine";
  import {
    blockChildren,
    checkboxFallback,
    iconFallback,
    treeEngine,
    type RenderChild,
    type RenderElement,
  } from "@/render/renderNode";
  import { resolveBlockPart } from "../MarBlockReader/views";
  import BlockNode from "./BlockNode.svelte";
  import BlockText from "./BlockText.svelte";
  import BlockTree from "./BlockTree.svelte";
  import RenderNode from "./RenderNode.svelte";
  import { resolveBlockEditView } from "./views";

  const { node, engine }: { node: RenderChild; engine: BlockEngine } = $props();

  const Icon = resolveBlockPart("icon")?.component;
  const Checkbox = resolveBlockPart("checkbox")?.component;

  const elementProps = (element: RenderElement): Record<string, unknown> => ({
    ...element.attrs,
    ...Object.fromEntries(Object.entries(element.on ?? {}).map(([name, fn]) => [`on${name}`, fn])),
  });

  const keyOf = (child: RenderChild, index: number): string | number =>
    child !== null && typeof child === "object" && "key" in child && child.key !== undefined
      ? child.key
      : index;
</script>

{#snippet element(el: RenderElement)}{#if el.children?.length}<svelte:element this={el.tag} {...elementProps(el)}>{#each el.children as child, i (keyOf(child, i))}<RenderNode node={child} {engine} />{/each}</svelte:element>{:else}<svelte:element this={el.tag} {...elementProps(el)}></svelte:element>{/if}{/snippet}

{#if node === null}{:else if typeof node === "string"}{node}{:else if node.type === "element"}{@render element(node)}{:else if node.type === "text"}<BlockText block={node.block} {engine} headingNumber={node.headingNumber} />{:else if node.type === "tree"}<BlockTree ids={node.ids} engine={treeEngine(engine, node)} />{:else if node.type === "block"}<BlockNode block={node.block} {engine} />{:else if node.type === "view"}{@const View = resolveBlockEditView(node.kind)?.component}{#if View}<View {...node.props}>{#snippet children()}<RenderNode node={blockChildren(node.block)} {engine} />{/snippet}</View>{/if}{:else if node.type === "icon"}{#if Icon}<Icon icon={node.icon} {...node.attrs} />{:else}{@render element(iconFallback(node))}{/if}{:else if node.type === "checkbox"}{#if Checkbox}<Checkbox {...node.attrs} value={node.checked} disabled={node.disabled} onchange={node.update} />{:else}{@render element(checkboxFallback(node))}{/if}{/if}
