import { defineComponent, h, provide, ref, type Component, type PropType, type VNode } from "vue";
import type { BlockId, MarBlock } from "../model/types";
import type { ReaderEngine } from "../reader/engine";
import {
  blockChildren,
  checkboxFallback,
  iconFallback,
  type RenderChild,
  type RenderEvents,
  type RenderNode,
  type RenderState,
  type RenderTree,
} from "./renderTypes";
import { hasBlockView, resolveBlockPart, resolveBlockView } from "./views/registry";
import { BLOCK_CHILDREN } from "./views/nodeViewBridge";
import "./signals";

const listeners = (on: RenderEvents = {}): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(on).map(([name, fn]) => [`on${name.charAt(0).toUpperCase()}${name.slice(1)}`, fn]),
  );

export interface VueDrawing<E extends ReaderEngine> {
  node: (engine: E, block: MarBlock, state: RenderState) => RenderNode;
  blocks: (engine: E, ids: BlockId[]) => { block: MarBlock; headingNumber: string | undefined }[];
  Text: Component;
  nested: (engine: E, node: RenderTree) => E;
}

/** The block node and block tree components of one drawing, editor or reader, which draw each other. */
export const createDrawing = <E extends ReaderEngine>(drawing: VueDrawing<E>) => {
  const toVNode = (engine: E, node: RenderChild): VNode | string | null => {
    if (node === null || typeof node === "string") return node;
    switch (node.type) {
      case "element":
        return h(
          node.tag,
          { key: node.key, ...node.attrs, ...listeners(node.on) },
          (node.children ?? []).map((child) => toVNode(engine, child)),
        );
      case "text":
        return h(drawing.Text, {
          key: node.key,
          block: node.block,
          engine,
          headingNumber: node.headingNumber,
        });
      case "tree":
        return h(BlockTree, { key: node.key, ids: node.ids, engine: drawing.nested(engine, node) });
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

  const BlockNode: Component = defineComponent({
    name: "BlockNode",
    props: {
      block: { type: Object as PropType<MarBlock>, required: true },
      engine: { type: Object as PropType<E>, required: true },
      headingNumber: { type: String, default: undefined },
    },
    setup(props) {
      const active = ref(0);
      provide(BLOCK_CHILDREN, () => toVNode(props.engine as E, blockChildren(props.block)) as VNode);
      return () =>
        toVNode(
          props.engine as E,
          drawing.node(props.engine as E, props.block, {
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

  const BlockTree: Component = defineComponent({
    name: "BlockTree",
    props: {
      ids: { type: Array as PropType<BlockId[]>, default: () => [] },
      engine: { type: Object as PropType<E>, required: true },
    },
    setup(props) {
      return () =>
        drawing.blocks(props.engine as E, props.ids).map(({ block, headingNumber }) =>
          h(BlockNode, { key: block.id, block, engine: props.engine, headingNumber }),
        );
    },
  });

  return { BlockNode, BlockTree };
};
