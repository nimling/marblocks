import type { BlockMenuHook } from "../../interaction/blockOptions";

export const inputsMenu: BlockMenuHook[] = [
  {
    kinds: ["textInput"],
    build: (ctx) => {
      const { options, a, flag, toggle, setOption } = ctx;
      const multiline = a.multiline === true;
      options.push(
        toggle("Lines", multiline ? "align-left" : "menu", flag("multiline", multiline), "Multiline", "Single line", (next) => setOption({ multiline: next })),
      );
    },
  },
  {
    kinds: ["choiceInput"],
    build: (ctx) => {
      const { options, a, flag, pick, toggle, setOption } = ctx;
      const multi = a.multi === true;
      const choiceOptions = Array.isArray(a.options) ? (a.options as string[]) : [];
      const target = String(a.target ?? "");
      options.push(
        toggle("Selection", multi ? "check-square" : "circle", flag("multi", multi), "Multiple answers", "One answer", (next) => setOption({ multi: next })),
        pick(
          "Options from",
          "users",
          ["none", "employee"],
          target || "none",
          (v) => setOption({ target: v === "none" ? "" : v }),
          (v) => (v === "none" ? "Written here" : "Employees"),
          {
            none: { icon: "list", desc: "Options written in the block" },
            employee: { icon: "users", desc: "Employees the reader can read" },
          },
        ),
        {
          title: "Sort options",
          icon: "sort",
          description: "Order the list A to Z",
          run: () => setOption({ options: [...choiceOptions].sort((x, y) => x.localeCompare(y)) }),
        },
      );
    },
  },
  {
    kinds: ["ratingInput"],
    build: (ctx) => {
      const { options, a, pick, setOption } = ctx;
      const max = Math.min(10, Math.max(2, Number(a.max) || 5));
      options.push(
        pick(
          "Scale",
          "sort",
          ["2", "3", "4", "5", "6", "7", "8", "9", "10"],
          String(max),
          (v) => setOption({ max: Number(v) }),
          (v) => `1 to ${v}`,
        ),
      );
    },
  },
  {
    kinds: ["textInput", "choiceInput", "ratingInput"], group: true,
    build: (ctx) => {
      const { options, a, flag, toggle, field, setOption } = ctx;
    const required = a.required === true;
    const answerable = a.interactive !== false;
    const script = String(a.script ?? "");
    options.push(
      toggle("Answer", required ? "circle-check" : "circle", flag("required", required), "Required", "Optional", (next) => setOption({ required: next })),
      toggle("Read view", answerable ? "eye" : "lock", flag("interactive", answerable), "Answerable", "Locked", (next) => setOption({ interactive: next })),
      field("Script", "code", script || "A formula over the other inputs, evaluated on the server", script, "quality + delivery", (next) => setOption({ script: next.trim() })),
    );
    },
  },
];
