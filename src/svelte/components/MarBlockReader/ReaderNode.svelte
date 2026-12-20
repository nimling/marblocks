<script lang="ts">
  import type { RenderChild, RenderElement } from "@/render/renderTypes";
  import { checkboxFallback } from "@/render/renderTypes";
  import BlockIcon from "./BlockIcon.svelte";
  import BlockNode from "./BlockNode.svelte";
  import BlockText from "./BlockText.svelte";
  import BlockTree from "./BlockTree.svelte";
  import ReaderNode from "./ReaderNode.svelte";
  import { resolveBlockPart } from "./views";

  const { node }: { node: RenderChild } = $props();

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

{#snippet element(el: RenderElement)}{#if el.children?.length}<svelte:element this={el.tag} {...elementProps(el)}>{#each el.children as child, i (keyOf(child, i))}<ReaderNode node={child} />{/each}</svelte:element>{:else}<svelte:element this={el.tag} {...elementProps(el)}></svelte:element>{/if}{/snippet}

{#if node === null}{:else if typeof node === "string"}{node}{:else if node.type === "element"}{@render element(node)}{:else if node.type === "text"}<BlockText block={node.block} headingNumber={node.headingNumber} />{:else if node.type === "tree"}<BlockTree ids={node.ids} nested={node.engine} />{:else if node.type === "block"}<BlockNode block={node.block} />{:else if node.type === "icon"}<BlockIcon icon={node.icon as never} {...node.attrs} />{:else if node.type === "checkbox"}{#if Checkbox}<Checkbox {...node.attrs} value={node.checked} disabled={node.disabled} onchange={node.update} />{:else}{@render element(checkboxFallback(node))}{/if}{/if}
