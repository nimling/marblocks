import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  render,
  type PropType,
} from "vue";
import type { MarBlock } from "../model/types";
import type { BlockEngine } from "../engine/BlockEngine";
import { resolveBlockPart } from "./views/registry";
import { blockTag } from "./nodeProps";
import { blockEditTextAttrs, createBlockEditText } from "./editText";
import "./signals";

const mountIcon = (host: HTMLElement, icon: string): (() => void) => {
  const part = resolveBlockPart("icon");
  if (!part) return () => {};
  render(h(part.component, { icon }), host);
  return () => render(null, host);
};

export const MarBlockEditText = defineComponent({
  name: "MarBlockEditText",
  props: {
    block: { type: Object as PropType<MarBlock>, required: true },
    engine: { type: Object as PropType<BlockEngine>, required: true },
    headingNumber: { type: String, default: undefined },
  },
  setup(props) {
    const el = ref<HTMLElement | null>(null);
    const text = createBlockEditText(props.engine, mountIcon);
    const sync = (): void => text.update(el.value, props.block);

    onMounted(sync);
    onUpdated(sync);
    onBeforeUnmount(text.destroy);

    return () =>
      h(blockTag(props.block), {
        ref: el,
        ...blockEditTextAttrs(props.engine, props.block, props.headingNumber),
      });
  },
});
