import type { BlockMenuHook, ChoiceMeta } from "../../interaction/blockOptions";
import type { ReadMode } from "../../model/types";

const calloutVariants = [
  "info", "success", "warn", "danger", "neutral",
  "tip", "note", "warning", "check", "abstract", "question", "failure", "bug", "example", "quote", "highlight",
];
const calloutIcons: Record<string, string> = {
  info: "info",
  success: "circle-check",
  warn: "triangle-alert",
  danger: "circle-error",
  neutral: "bookmark",
  tip: "star",
  note: "file-text",
  warning: "triangle-alert",
  check: "check-square",
  abstract: "list",
  question: "comment",
  failure: "circle-error",
  bug: "code",
  example: "chevron-right",
  quote: "bookmark",
  highlight: "sparkles",
};
const CALLOUT_META: ChoiceMeta = {
  info: { icon: "info", desc: "Information" },
  success: { icon: "circle-check", desc: "Success" },
  warn: { icon: "triangle-alert", desc: "Warning" },
  danger: { icon: "circle-error", desc: "Error" },
  neutral: { icon: "bookmark", desc: "Neutral" },
  tip: { icon: "star", desc: "Tip" },
  note: { icon: "file-text", desc: "Note" },
  warning: { icon: "triangle-alert", desc: "Warning" },
  check: { icon: "check-square", desc: "Check" },
  abstract: { icon: "list", desc: "Abstract" },
  question: { icon: "comment", desc: "Question" },
  failure: { icon: "circle-error", desc: "Failure" },
  bug: { icon: "code", desc: "Bug" },
  example: { icon: "chevron-right", desc: "Example" },
  quote: { icon: "bookmark", desc: "Quote" },
  highlight: { icon: "sparkles", desc: "Highlight" },
};
const readModes = ["document", "section"];
const readModeLabel: Record<string, string> = {
  document: "Whole document",
  section: "One section",
};
const READ_MODE_META: ChoiceMeta = {
  document: { icon: "file", desc: "Read the document as one page" },
  section: { icon: "list", desc: "Reveal one section at a time" },
};

export const containersMenu: BlockMenuHook[] = [
  {
    kinds: ["toggle"], shared: true,
    build: (ctx) => {
      const { options, a, flag, toggle, setOption } = ctx;
    if (typeof a.background !== "boolean") return;
    options.push(toggle("Background", "square", flag("background", a.background), "On", "Off", (next) => setOption({ background: next })));
    },
  },
  {
    kinds: ["section"], shared: true,
    build: (ctx) => {
      const { options, common, pick, setRecord } = ctx;
    options.push(
      pick("Read mode", "book", readModes, common((b) => b.read) ?? "", (v) => setRecord({ read: v as ReadMode }), (v) => readModeLabel[v] ?? v, READ_MODE_META),
    );
    },
  },
  {
    kinds: ["toggle"],
    build: (ctx) => {
      const { options, a, flag, toggle, setOption } = ctx;
      options.push(
        toggle(
          "Default state",
          a.open !== false ? "chevron-down" : "chevron-right",
          flag("open", a.open !== false),
          "Open",
          "Collapsed",
          (next) => setOption({ open: next }),
        ),
      );
    },
  },
  {
    kinds: ["callout"],
    build: (ctx) => {
      const { options, a, pick, setOption } = ctx;
      const variant = String(a.variant ?? "info");
      options.push(
        pick("Style", calloutIcons[variant] ?? "info", calloutVariants, variant, (v) => setOption({ variant: v, icon: calloutIcons[v] }), undefined, CALLOUT_META),
      );
    },
  },
  {
    kinds: ["columnList"],
    build: (ctx) => {
      const { options, blockId, many, engine, pick } = ctx;
      const { makeBlock, putBlocks, insertBlock, removeBlock, updateBlock, childBlocks } = ctx.kit;
      const cols = childBlocks(engine.doc.value, blockId);
      const spans = cols.map((c) => Math.max(1, Number(c.options.span) || 1));
      const preset = spans.join(":");
      const setSpans = (next: number[]): void =>
        engine.dispatch((doc) => {
          let out = doc;
          cols.forEach((col, i) => {
            const span = next[i] ?? 1;
            out = updateBlock(out, col.id, (b) => ({
              ...b,
              options: { ...b.options, span },
            }));
          });
          return { doc: out };
        });
      const presets =
        cols.length === 2
          ? ["1:1", "1:2", "2:1", "1:3", "3:1"]
          : [cols.map(() => "1").join(":")];
      if (!many) {
        options.push(
          pick(
            "Split",
            "sidebar",
            presets,
            presets.includes(preset) ? preset : presets[0] ?? "1:1",
            (v) => setSpans(v.split(":").map((n) => Number(n) || 1)),
            (v) => (v.split(":").every((n) => n === "1") ? "Equal" : v),
          ),
        );
      }
      options.push(
        {
          title: "Add column",
          icon: "plus",
          description: `${cols.length + 1} across`,
          run: () =>
            engine.dispatch((doc) => {
              const paragraph = makeBlock("paragraph");
              const column = makeBlock("column", { span: 1 }, [paragraph.id]);
              return {
                doc: insertBlock(putBlocks(doc, [paragraph]), column, blockId, cols.length),
              };
            }),
        },
        {
          title: "Remove column",
          icon: "minus",
          description:
            cols.length > 2 ? `${cols.length - 1} across` : "Keeps two columns",
          run: () => {
            const last = cols[cols.length - 1];
            if (!last || cols.length <= 2) return;
            engine.dispatch((doc) => ({ doc: removeBlock(doc, last.id) }));
          },
        },
      );
    },
  },
];
