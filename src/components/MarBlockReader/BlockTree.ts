import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, render, type PropType } from "vue";
import type { MarBlock } from "@/model/types";
import type { ReaderEngine } from "@/reader/engine";
import { drawBlockNode, drawBlockTree } from "@/reader/draw";
import { createReaderText, readerTextAttrs } from "@/reader/text";
import { blockTag } from "@/render/nodeProps";
import { resolveBlockPart } from "@/render/views/registry";
import { createDrawing } from "@/render/vueDrawing";

const mountIcon = (host: HTMLElement, icon: string): (() => void) => {
  const part = resolveBlockPart("icon");
  if (!part) return () => {};
  render(h(part.component, { icon }), host);
  return () => render(null, host);
};

const MarBlockReadText = defineComponent({
  name: "MarBlockReadText",
  props: {
    block: { type: Object as PropType<MarBlock>, required: true },
    engine: { type: Object as PropType<ReaderEngine>, required: true },
    headingNumber: { type: String, default: undefined },
  },
  setup(props) {
    const el = ref<HTMLElement | null>(null);
    const text = createReaderText(props.engine, mountIcon);
    const sync = (): void => text.update(el.value, props.block);

    onMounted(sync);
    onUpdated(sync);
    onBeforeUnmount(text.destroy);

    return () => h(blockTag(props.block), { ref: el, ...readerTextAttrs(props.block, props.headingNumber) });
  },
});

export const { BlockNode, BlockTree } = createDrawing<ReaderEngine>({
  node: drawBlockNode,
  blocks: drawBlockTree,
  Text: MarBlockReadText,
  nested: (engine, node) => node.engine ?? engine,
});
