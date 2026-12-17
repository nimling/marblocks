import { defineComponent, h, provide, ref, type Component, type PropType, type VNode } from "vue";
import type { BlockId, MarBlock } from "../model/types";
import type { BlockEngine } from "../engine/BlockEngine";
import {
  blockChildren,
  checkboxFallback,
  iconFallback,
  renderBlockNode,
  renderBlockTree,
  type RenderChild,
  type RenderEvents,
} from "./renderNode";
import { hasBlockView, resolveBlockPart, resolveBlockView } from "./views/registry";
import { BLOCK_CHILDREN } from "./views/nodeViewBridge";
import { MarBlockEditText } from "./MarBlockEditText";
import "./signals";

const listeners = (on: RenderEvents = {}): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(on).map(([name, fn]) => [`on${name.charAt(0).toUpperCase()}${name.slice(1)}`, fn]),
  );

const toVNode = (engine: BlockEngine, node: RenderChild): VNode | string | null => {
  if (node === null || typeof node === "string") return node;
  switch (node.type) {
    case "element":
      return h(
        node.tag,
        { key: node.key, ...node.attrs, ...listeners(node.on) },
        (node.children ?? []).map((child) => toVNode(engine, child)),
      );
    case "text":
      return h(MarBlockEditText, {
        key: node.key,
        block: node.block,
        engine,
        headingNumber: node.headingNumber,
      });
    case "tree":
      return h(BlockTree, { key: node.key, ids: node.ids, engine: node.engine ?? engine });
    case "block":
      return h(BlockNode, { key: node.key, block: node.block, engine });
    case "view": {
      const view = resolveBlockView(node.kind);
      return view ? h(view.component, { key: node.key, ...node.props }) : null;
    }
    case "icon": {
      const part = resolveBlockPart("icon");
      return part
        ? h(part.component, { key: node.key, icon: node.icon, ...node.attrs })
        : toVNode(engine, iconFallback(node));
    }
    case "checkbox": {
      const part = resolveBlockPart("checkbox");
      return part
        ? h(part.component, {
            key: node.key,
            ...node.attrs,
            disabled: node.disabled,
            modelValue: node.checked,
            "onUpdate:modelValue": node.update,
          })
        : toVNode(engine, { ...checkboxFallback(node), key: node.key });
    }
  }
};

export const BlockNode: Component = defineComponent({
  name: "BlockNode",
  props: {
    block: { type: Object as PropType<MarBlock>, required: true },
    engine: { type: Object as PropType<BlockEngine>, required: true },
    headingNumber: { type: String, default: undefined },
  },
  setup(props) {
    const active = ref(0);
    provide(BLOCK_CHILDREN, () => toVNode(props.engine, blockChildren(props.block)) as VNode);
    return () =>
      toVNode(
        props.engine,
        renderBlockNode(props.engine, props.block, {
          headingNumber: props.headingNumber,
          active: active.value,
          setActive: (index) => {
            active.value = index;
          },
          hasView: hasBlockView,
        }),
      );
  },
});

export const BlockTree: Component = defineComponent({
  name: "BlockTree",
  props: {
    ids: { type: Array as PropType<BlockId[]>, default: () => [] },
    engine: { type: Object as PropType<BlockEngine>, required: true },
  },
  setup(props) {
    return () =>
      renderBlockTree(props.engine, props.ids).map(({ block, headingNumber }) =>
        h(BlockNode, { key: block.id, block, engine: props.engine, headingNumber }),
      );
  },
});
