<script lang="ts">
  import { mount, onDestroy, unmount, untrack } from "svelte";
  import type { BlockEngine } from "@/engine/BlockEngine";
  import type { MarBlock } from "@/model/types";
  import { blockEditTextAttrs, createBlockEditText } from "@/render/editText";
  import { blockTag } from "@/render/nodeProps";
  import { resolveBlockPart } from "../MarBlockReader/views";

  const {
    block,
    engine,
    headingNumber,
  }: { block: MarBlock; engine: BlockEngine; headingNumber?: string } = $props();

  let el = $state<HTMLElement>();

  const mountIcon = (host: HTMLElement, icon: string): (() => void) => {
    const part = resolveBlockPart("icon");
    if (!part) return () => {};
    const app = mount(part.component, { target: host, props: { icon } });
    return () => void unmount(app);
  };

  const text = createBlockEditText(untrack(() => engine), mountIcon);

  $effect(() => {
    text.update(el ?? null, block);
  });

  onDestroy(text.destroy);
</script>

<svelte:element this={blockTag(block)} bind:this={el} {...blockEditTextAttrs(engine, block, headingNumber)}></svelte:element>
