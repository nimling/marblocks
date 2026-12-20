import type { BlockId, MarBlock } from "../model/types";
import type { ReaderEngine } from "../reader/engine";
import {
  blockChildren,
  checkboxFallback,
  iconFallback,
  type RenderAttrs,
  type RenderChild,
  type RenderEvents,
  type RenderNode,
  type RenderState,
} from "../render/renderTypes";
import { blockTag } from "../render/nodeProps";
import { hasBlockView, resolveBlockPart, resolveBlockView, type ElementView } from "./registry";

/** What a tree renderer needs from the drawing it renders for: the block nodes, the text of a block and the engine of a nested document. */
export interface TreeDrawing<E extends ReaderEngine> {
  node: (engine: E, block: MarBlock, state: RenderState) => RenderNode;
  blocks: (engine: E, ids: BlockId[]) => { block: MarBlock; headingNumber: string | undefined }[];
  textAttrs: (engine: E, block: MarBlock, headingNumber: string | undefined) => RenderAttrs;
  text: (engine: E, mountIcon: (host: HTMLElement, icon: string) => () => void) => {
    update: (el: HTMLElement | null, block: MarBlock) => void;
    destroy: () => void;
  };
  nested: (engine: E, node: { engine?: ReaderEngine }) => E;
}

type VNode =
  | { kind: "el"; key: string; tag: string; attrs: RenderAttrs; on: RenderEvents; children: VNode[] }
  | { kind: "text"; key: string; tag: string; block: MarBlock; attrs: RenderAttrs }
  | { kind: "view"; key: string; tag: string; type: string; props: Record<string, unknown>; children: VNode[] }
  | { kind: "part"; key: string; tag: string; part: "icon" | "checkbox"; props: Record<string, unknown> }
  | { kind: "str"; key: string; tag: string; value: string }
  | { kind: "nested"; key: string; tag: string; engine: ReaderEngine; ids: BlockId[] };

interface Mounted {
  vnode: VNode;
  dom: Node;
  children: Mounted[];
  attrs: RenderAttrs;
  on: RenderEvents;
  text?: ReturnType<TreeDrawing<ReaderEngine>["text"]>;
  view?: ElementView;
  content?: HTMLElement;
  nested?: TreeRenderer;
}

export interface TreeRenderer {
  render: (ids: BlockId[]) => void;
  destroy: () => void;
}

const mountIcon = (host: HTMLElement, icon: string): (() => void) => {
  const part = resolveBlockPart("icon");
  if (!part) return () => {};
  const view = part.mount({ icon });
  host.appendChild(view.el);
  return () => {
    view.destroy?.();
    view.el.parentNode?.removeChild(view.el);
  };
};

const setAttr = (el: Element, name: string, value: RenderAttrs[string]): void => {
  if (name === "checked" || name === "disabled" || name === "hidden") {
    (el as unknown as Record<string, unknown>)[name] = value === true;
    return;
  }
  if (value === undefined || value === false) el.removeAttribute(name);
  else el.setAttribute(name, value === true ? "" : String(value));
};

export const drawTree = <E extends ReaderEngine>(
  engine: E,
  surface: HTMLElement,
  drawing: TreeDrawing<E>,
): TreeRenderer => {
  const active = new Map<BlockId, number>();
  let mounted: Mounted[] = [];
  let ids: BlockId[] = [];

  const rerender = (): void => render(ids);

  const blockNode = (block: MarBlock, headingNumber: string | undefined): VNode[] =>
    expand(
      drawing.node(engine, block, {
        headingNumber,
        active: active.get(block.id) ?? 0,
        setActive: (index) => {
          active.set(block.id, index);
          rerender();
        },
        hasView: hasBlockView,
      }),
      `b:${block.id}`,
    );

  const tree = (blockIds: BlockId[]): VNode[] =>
    drawing.blocks(engine, blockIds).flatMap(({ block, headingNumber }) => blockNode(block, headingNumber));

  const expand = (node: RenderChild, fallbackKey: string): VNode[] => {
    if (node === null) return [];
    if (typeof node === "string") return [{ kind: "str", key: fallbackKey, tag: "#text", value: node }];
    const key = "key" in node && node.key !== undefined ? `k:${String(node.key)}` : fallbackKey;
    switch (node.type) {
      case "element":
        return [
          {
            kind: "el",
            key,
            tag: node.tag,
            attrs: node.attrs ?? {},
            on: node.on ?? {},
            children: (node.children ?? []).flatMap((child, i) => expand(child, `i:${i}`)),
          },
        ];
      case "text":
        return [
          {
            kind: "text",
            key,
            tag: blockTag(node.block),
            block: node.block,
            attrs: drawing.textAttrs(engine, node.block, node.headingNumber),
          },
        ];
      case "tree":
        return node.engine && node.engine !== engine
          ? [{ kind: "nested", key, tag: "nested", engine: node.engine, ids: node.ids }]
          : tree(node.ids);
      case "block":
        return blockNode(node.block, undefined);
      case "view":
        return [
          {
            kind: "view",
            key,
            tag: node.kind,
            type: node.kind,
            props: node.props,
            children: expand(blockChildren(node.block), "content"),
          },
        ];
      case "icon":
        return resolveBlockPart("icon")
          ? [{ kind: "part", key, tag: "icon", part: "icon", props: { icon: node.icon, ...node.attrs } }]
          : expand(iconFallback(node), key);
      case "checkbox":
        return resolveBlockPart("checkbox")
          ? [
              {
                kind: "part",
                key,
                tag: "checkbox",
                part: "checkbox",
                props: { ...node.attrs, checked: node.checked, disabled: node.disabled, change: node.update },
              },
            ]
          : expand({ ...checkboxFallback(node), key: node.key }, key);
    }
  };

  const applyElement = (m: Mounted, attrs: RenderAttrs, on: RenderEvents): void => {
    const el = m.dom as HTMLElement;
    for (const name of Object.keys(m.attrs)) if (!(name in attrs)) setAttr(el, name, undefined);
    for (const [name, value] of Object.entries(attrs)) if (m.attrs[name] !== value) setAttr(el, name, value);
    for (const name of Object.keys(on)) {
      if (!(name in m.on)) {
        el.addEventListener(name, (e) => (m.on as Record<string, ((e: Event) => void) | undefined>)[name]?.(e));
      }
    }
    m.attrs = attrs;
    m.on = { ...m.on, ...on };
    for (const name of Object.keys(m.on)) {
      if (!(name in on)) (m.on as Record<string, unknown>)[name] = undefined;
    }
  };

  const create = (vnode: VNode): Mounted => {
    if (vnode.kind === "str") return { vnode, dom: document.createTextNode(vnode.value), children: [], attrs: {}, on: {} };
    if (vnode.kind === "el") {
      const m: Mounted = { vnode, dom: document.createElement(vnode.tag), children: [], attrs: {}, on: {} };
      applyElement(m, vnode.attrs, vnode.on);
      m.children = patch(m.dom as HTMLElement, [], vnode.children);
      return m;
    }
    if (vnode.kind === "text") {
      const m: Mounted = { vnode, dom: document.createElement(vnode.tag), children: [], attrs: {}, on: {} };
      applyElement(m, vnode.attrs, {});
      m.text = drawing.text(engine, mountIcon);
      m.text.update(m.dom as HTMLElement, vnode.block);
      return m;
    }
    if (vnode.kind === "nested") {
      const dom = document.createElement("div");
      dom.className = "mar-be-nested";
      const nested = drawTree(drawing.nested(engine, vnode), dom, drawing);
      nested.render(vnode.ids);
      return { vnode, dom, children: [], attrs: {}, on: {}, nested };
    }
    if (vnode.kind === "part") {
      const view = (resolveBlockPart(vnode.part) as NonNullable<ReturnType<typeof resolveBlockPart>>).mount(vnode.props);
      return { vnode, dom: view.el, children: [], attrs: {}, on: {}, view };
    }
    const content = document.createElement("div");
    content.setAttribute("data-node-view-content", "");
    const view = (resolveBlockView(vnode.type) as NonNullable<ReturnType<typeof resolveBlockView>>).mount(
      vnode.props,
      content,
    );
    const m: Mounted = { vnode, dom: view.el, children: [], attrs: {}, on: {}, view, content };
    m.children = patch(content, [], vnode.children);
    return m;
  };

  const update = (m: Mounted, vnode: VNode): void => {
    if (vnode.kind === "str") {
      if ((m.vnode as typeof vnode).value !== vnode.value) m.dom.textContent = vnode.value;
    } else if (vnode.kind === "el") {
      applyElement(m, vnode.attrs, vnode.on);
      m.children = patch(m.dom as HTMLElement, m.children, vnode.children);
    } else if (vnode.kind === "text") {
      applyElement(m, vnode.attrs, {});
      m.text?.update(m.dom as HTMLElement, vnode.block);
    } else if (vnode.kind === "nested") {
      if ((m.vnode as typeof vnode).engine !== vnode.engine) {
        m.nested?.destroy();
        m.nested = drawTree(drawing.nested(engine, vnode), m.dom as HTMLElement, drawing);
      }
      m.nested?.render(vnode.ids);
    } else {
      m.view?.update?.(vnode.props);
      if (vnode.kind === "view" && m.content) m.children = patch(m.content, m.children, vnode.children);
    }
    m.vnode = vnode;
  };

  const destroy = (m: Mounted): void => {
    for (const child of m.children) destroy(child);
    m.text?.destroy();
    m.view?.destroy?.();
    m.nested?.destroy();
  };

  const patch = (parent: HTMLElement, old: Mounted[], next: VNode[]): Mounted[] => {
    const pool = new Map<string, Mounted>();
    for (const m of old) pool.set(`${m.vnode.kind}|${m.vnode.tag}|${m.vnode.key}`, m);
    const out: Mounted[] = [];
    let cursor: Node | null = old.length ? (old[0] as Mounted).dom : null;
    while (cursor && cursor.parentNode !== parent) cursor = null;
    cursor = parent.firstChild;
    for (const vnode of next) {
      const id = `${vnode.kind}|${vnode.tag}|${vnode.key}`;
      let m = pool.get(id);
      if (m) {
        pool.delete(id);
        update(m, vnode);
      } else {
        m = create(vnode);
      }
      if (m.dom !== cursor) parent.insertBefore(m.dom, cursor);
      else cursor = cursor.nextSibling;
      out.push(m);
    }
    for (const m of pool.values()) {
      destroy(m);
      if (m.dom.parentNode === parent) parent.removeChild(m.dom);
    }
    return out;
  };

  const render = (blockIds: BlockId[]): void => {
    ids = blockIds;
    mounted = patch(surface, mounted, tree(blockIds));
  };

  return {
    render,
    destroy: () => {
      for (const m of mounted) {
        destroy(m);
        if (m.dom.parentNode === surface) surface.removeChild(m.dom);
      }
      mounted = [];
    },
  };
};
