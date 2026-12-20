import type { BlockMenuHook } from "../../interaction/blockOptions";

export const documentMenu: BlockMenuHook[] = [
  {
    kinds: ["template"],
    build: (ctx) => {
      const { options, a, block, field, setOption } = ctx;
      const { contentShapeOf } = ctx.kit;
      const fieldPath = String(a.field ?? "");
      const repeats = contentShapeOf(block) === "slot";
      options.push(
        field("Field", repeats ? "sitemap" : "link", fieldPath || "No field named", fieldPath, repeats ? "order.lines" : "customer.name", (next) => setOption({ field: next })),
      );
    },
  },
];
