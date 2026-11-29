import { defineComponent, h, type PropType, type VNode } from "vue";
import type { Delta, DeltaOp, LinkMark, MarkType, RefOp } from "../model/types";
import { isRefOp, isTextOp, linkOf, markNames } from "../model/delta";
import { resolveBlockPart } from "./views/registry";
import type { IconType } from "@/types/icon.types";

const markOrder: MarkType[] = ["link", "bold", "italic", "strike", "code"];

const wrapMark = (type: MarkType, link: LinkMark | null, child: VNode | string): VNode => {
  switch (type) {
    case "bold":
      return h("strong", child);
    case "italic":
      return h("em", child);
    case "code":
      return h("code", child);
    case "strike":
      return h("s", child);
    case "link":
      return h(
        "a",
        { href: link?.href ?? "", target: link?.target, rel: link?.rel },
        child,
      );
  }
};

const renderRef = (op: RefOp): VNode => {
  const attrs = op.attrs ?? {};
  if (op.insert.ref === "break") return h("br");
  if (op.insert.ref === "image") {
    const href = String(attrs.href ?? "");
    const img = h("img", {
      "data-type": "inline-image",
      class: "mar-be-inline-image",
      src: String(attrs.src ?? ""),
      alt: String(attrs.alt ?? ""),
    });
    return href ? h("a", { href, target: "_blank", rel: "noopener" }, [img]) : img;
  }
  const href = String(attrs.href ?? "");
  const icon = (String(attrs.icon ?? "") || "at") as IconType;
  const part = resolveBlockPart("icon");
  return h(
    "span",
    {
      "data-type": "mention",
      class: href ? "mar-be-mention mar-be-mention-link" : "mar-be-mention",
      contenteditable: "false",
    },
    [
      h("span", { class: "mar-be-mention-icon" }, part ? [h(part.component, { icon })] : []),
      h("span", { class: "mar-be-mention-label" }, String(attrs.label ?? "")),
    ],
  );
};

const renderOp = (op: DeltaOp): VNode => {
  if (isRefOp(op)) return renderRef(op);
  if (!isTextOp(op)) return h("span");
  const names = markNames(op);
  const link = linkOf(op);
  let node: VNode | string = op.insert;
  const ordered = markOrder.filter((type) => names.includes(type));
  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    node = wrapMark(ordered[i] as MarkType, link, node);
  }
  return typeof node === "string" ? h("span", node) : node;
};

export const InlineRenderer = defineComponent({
  name: "InlineRenderer",
  props: {
    content: { type: Array as PropType<Delta>, default: () => [] },
  },
  setup(props) {
    return () => {
      if (!props.content.length) return [h("br")];
      return props.content.map(renderOp);
    };
  },
});
