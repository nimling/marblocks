import type { BlockEngine, Mutator } from "../engine/BlockEngine";
import type {
  BlockId,
  EditMode,
  FontFamily,
  FontSize,
  LineHeight,
  MarBlock,
  MarDocument,
} from "../model/types";
import { ancestorContentLocked, childBlocks, descendantIds, getBlock, insertBlock, isBlockLocked, isContentLocked, locate, putBlocks, removeBlock, sharedText, updateBlock, type SharedText } from "../model/tree";
import { contentShapeOf, getMediaOptions, makeBlock } from "../model/schema";
import { pluginMenus } from "../plugins";
import { readsAsLink } from "../render/nodeProps";
import { mediaFrame } from "../render/mediaFrame";
import type { MarMediaFrame, MarMediaKind } from "../types/media.types";
import { deltaText } from "../model/delta";
import { cutBlocks, putGuarded, setBlockKind, takeGuarded } from "../ops/blocks";
import { setListType } from "../ops/lists";
import type { OverlayAnchorRect } from "../engine/config";
import { guardedDrawn, nestedEngine } from "../render/renderNode";
import { putHostData } from "../engine/hostData";
import { normalize } from "../model/normalize";
import { marDocumentFromContent } from "../serialize/json";
import type { MarBlockGuard } from "../types/marBlockEditor.types";

export interface BlockOptionChoice {
  title: string;
  icon?: string;
  description?: string;
  active?: boolean;
  run: () => void;
}

export interface BlockOptionInput {
  value: string;
  placeholder?: string;
  action?: string;
  apply: (value: string) => void | Promise<void>;
}

export interface BlockOption {
  title: string;
  icon: string;
  description?: string;
  shared?: boolean;
  run?: (anchor?: OverlayAnchorRect) => void;
  choices?: BlockOptionChoice[];
  input?: BlockOptionInput;
  submenu?: boolean;
}

export type ChoiceMeta = Record<string, { icon?: string; desc?: string }>;

/** What a block plugin's menu is handed: the blocks selected, the options built so far, and the builders the base menu uses itself. It adds its options with `options.push`. */
export interface BlockMenuContext {
  engine: BlockEngine;
  blocks: MarBlock[];
  block: MarBlock;
  blockId: BlockId;
  ids: BlockId[];
  many: boolean;
  /** The options the selected blocks share, with a mixed value cleared. */
  merged: { values: Record<string, unknown>; mixed: Set<string> };
  /** `merged.values`. */
  a: Record<string, unknown>;
  options: BlockOption[];
  authoring: boolean;
  common: <T>(read: (b: MarBlock) => T) => T | null;
  flag: (key: string, value: boolean) => boolean | null;
  pick: (
    title: string,
    icon: string,
    values: string[],
    current: string,
    apply: (value: string) => void,
    label?: (value: string) => string,
    meta?: ChoiceMeta,
  ) => BlockOption;
  toggle: (
    title: string,
    icon: string,
    value: boolean | null,
    onLabel: string,
    offLabel: string,
    set: (next: boolean) => void,
  ) => BlockOption;
  field: (
    title: string,
    icon: string,
    description: string,
    value: string,
    placeholder: string,
    apply: (value: string) => void | Promise<void>,
  ) => BlockOption;
  mediaField: (kind: MarMediaKind, title: string, current: string, key: string) => BlockOption;
  coordinatesField: (lat: number, lng: number) => BlockOption;
  addressField: (current: string, description: string) => BlockOption;
  /** The size options of a picture or a video: scale to fit, the `between` options, taller, shorter, reset and replace. */
  sized: (mediaKind: MarMediaKind, between: BlockOption[]) => BlockOption[];
  /** The framing options of a picture, a video and an image grid: size, aspect, focus across and down, and zoom. */
  framing: () => BlockOption[];
  setOption: (patch: Record<string, unknown>) => void;
  setRecord: (patch: Partial<Pick<MarBlock, "edit" | "read" | "inherits">>) => void;
  updateAll: (fn: (b: MarBlock) => MarBlock) => void;
  dispatchAll: (fn: (doc: MarDocument, id: BlockId) => MarDocument) => void;
  blockText: () => string;
  /** The model functions a menu builds with, handed over so a plugin carries no copy of the model. */
  kit: {
    makeBlock: typeof makeBlock;
    putBlocks: typeof putBlocks;
    insertBlock: typeof insertBlock;
    removeBlock: typeof removeBlock;
    updateBlock: typeof updateBlock;
    childBlocks: typeof childBlocks;
    contentShapeOf: typeof contentShapeOf;
    capitalize: (s: string) => string;
    fontSizes: string[];
    fontSizeLabel: Record<string, string>;
    FONT_SIZE_META: ChoiceMeta;
  };
}

/** One part of a block menu a plugin adds. A `shared` hook adds to the options every block carries, a `group` hook applies when every selected block is of one of its kinds, and any other applies when the selection is all of one of its kinds. */
export interface BlockMenuHook {
  kinds: string[];
  shared?: boolean;
  group?: boolean;
  build: (ctx: BlockMenuContext) => void;
}

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const alignIcon = (a: string): string =>
  a === "center"
    ? "align-center"
    : a === "right"
      ? "align-right"
      : a === "justify"
        ? "arrows-horizontal"
        : "align-left";

const ALIGNS = ["left", "center", "right"];
const paraAligns = ["left", "center", "right", "justify"];
const paraWidths = ["full", "narrow"];
const paraWraps = ["wrap", "balance", "nowrap"];
const lineHeights = ["tight", "normal", "relaxed", "loose"];
const fontSizes = ["sm", "md", "lg", "xl"];
const paraPadTops = ["none", "sm", "md", "lg"];
const OBJECT_FITS = ["cover", "contain", "fill", "none", "scale-down"];

/** The framing choices of a picture, a video and an image grid. The aspect is free when it is left out. */
const FRAME_SIZES = ["full", "medium", "small"];
const FRAME_ASPECTS = ["free", "1:1", "4:3", "3:2", "16:9", "9:16"];
const FRAME_ZOOMS = ["1", "1.5", "2", "3", "4"];
const FOCUS_VALUES = ["0", "0.5", "1"];
const FOCUS_X_LABEL: Record<string, string> = { "0": "Left", "0.5": "Center", "1": "Right" };
const FOCUS_Y_LABEL: Record<string, string> = { "0": "Top", "0.5": "Middle", "1": "Bottom" };

/** The zoom of a region: how many times the picture is enlarged to fill the frame, 1 when no region is set. */
const zoomOf = (frame: MarMediaFrame | null): number => (frame ? Math.round((1 / frame.width) * 10) / 10 : 1);

/** Where a region sits across or down the picture, 0 at the start, 0.5 in the middle and 1 at the end of the slack. */
const focusOf = (frame: MarMediaFrame | null, axis: "x" | "y"): number => {
  if (!frame) return 0.5;
  const size = axis === "x" ? frame.width : frame.height;
  const start = axis === "x" ? frame.x : frame.y;
  return size < 1 ? Math.min(1, Math.max(0, Math.round((start / (1 - size)) * 2) / 2)) : 0.5;
};

/** The region that zooms the picture by `zoom` around the focus. Null at a zoom of 1, when the picture is shown whole. */
const frameAt = (zoom: number, focusX: number, focusY: number): MarMediaFrame | null => {
  if (zoom <= 1) return null;
  const size = 1 / zoom;
  return { x: focusX * (1 - size), y: focusY * (1 - size), width: size, height: size };
};
const LANGUAGES = [
  "plaintext", "javascript", "typescript", "python", "go", "rust", "java",
  "c", "cpp", "csharp", "ruby", "php", "html", "css", "scss", "json", "yaml",
  "markdown", "bash", "sql", "graphql", "mermaid",
];

const quoteVariants = ["default", "primary", "muted"];
const quoteSizes = ["sm", "md", "lg"];
const orderedListStyles = ["decimal", "lower-alpha", "lower-roman"];

const ALIGN_META: ChoiceMeta = {
  left: { icon: "align-left", desc: "Align left" },
  center: { icon: "align-center", desc: "Center" },
  right: { icon: "align-right", desc: "Align right" },
};
const PARA_ALIGN_META: ChoiceMeta = {
  left: { icon: "align-left", desc: "Align left" },
  center: { icon: "align-center", desc: "Center" },
  right: { icon: "align-right", desc: "Align right" },
  justify: { icon: "arrows-horizontal", desc: "Fill the line" },
};
const PARA_WIDTH_META: ChoiceMeta = {
  full: { icon: "full-width", desc: "Full width" },
  narrow: { icon: "shrink", desc: "Reading column" },
};
const PARA_WRAP_META: ChoiceMeta = {
  wrap: { icon: "menu", desc: "Normal wrap" },
  balance: { icon: "menu", desc: "Balanced lines" },
  nowrap: { icon: "arrows-horizontal", desc: "Single line" },
};
const LINE_HEIGHT_META: ChoiceMeta = {
  tight: { icon: "text-height", desc: "Tight" },
  normal: { icon: "text-height", desc: "Normal" },
  relaxed: { icon: "text-height", desc: "Relaxed" },
  loose: { icon: "text-height", desc: "Loose" },
};
const FONT_SIZE_META: ChoiceMeta = {
  sm: { icon: "text-height" },
  md: { icon: "text-height" },
  lg: { icon: "text-height" },
  xl: { icon: "text-height" },
};
const PARA_PT_META: ChoiceMeta = {
  none: { icon: "minus" },
  sm: { icon: "arrow-up" },
  md: { icon: "arrow-up" },
  lg: { icon: "arrow-up" },
};
const fontSizeLabel: Record<string, string> = {
  sm: "Small",
  md: "Default",
  lg: "Large",
  xl: "Extra large",
};
const paraPadLabel: Record<string, string> = {
  none: "None",
  sm: "Small",
  md: "Medium",
  lg: "Large",
};
const FIT_META: ChoiceMeta = {
  cover: { icon: "expand", desc: "Fill, may crop" },
  contain: { icon: "expand", desc: "Fit inside" },
  fill: { icon: "expand", desc: "Stretch to fill" },
  none: { icon: "expand", desc: "Original size" },
  "scale-down": { icon: "expand", desc: "Shrink to fit" },
};
const QUOTE_VARIANT_META: ChoiceMeta = {
  default: { icon: "palette", desc: "Default" },
  primary: { icon: "palette", desc: "Accent color" },
  muted: { icon: "palette", desc: "Muted" },
};
const QUOTE_SIZE_META: ChoiceMeta = {
  sm: { icon: "text-height", desc: "Small" },
  md: { icon: "text-height", desc: "Medium" },
  lg: { icon: "text-height", desc: "Large" },
};
const ORDERED_META: ChoiceMeta = {
  decimal: { icon: "sort", desc: "1, 2, 3" },
  "lower-alpha": { icon: "sort", desc: "a, b, c" },
  "lower-roman": { icon: "sort", desc: "i, ii, iii" },
};
const editModes = ["open", "lockBlock", "lockContent", "locked"];
const editModeLabel: Record<string, string> = {
  open: "Fully editable",
  lockBlock: "Lock block",
  lockContent: "Lock content",
  locked: "Fully locked",
};
const EDIT_MODE_META: ChoiceMeta = {
  open: { icon: "unlock", desc: "Move, edit and delete freely" },
  lockBlock: { icon: "lock", desc: "Fixed in place, content editable" },
  lockContent: { icon: "lock", desc: "Movable, content read only" },
  locked: { icon: "lock", desc: "Fixed and read only" },
};
const fontFamilies: FontFamily[] = [
  "sans",
  "serif",
  "mono",
  "rounded",
  "inter",
  "source-serif",
  "jetbrains-mono",
  "nunito",
];
const fontFamilyLabel: Record<string, string> = {
  sans: "Sans",
  serif: "Serif",
  mono: "Mono",
  rounded: "Rounded",
  inter: "Inter",
  "source-serif": "Source Serif",
  "jetbrains-mono": "JetBrains Mono",
  nunito: "Nunito",
};
const FONT_FAMILY_META: ChoiceMeta = {
  sans: { icon: "file-font", desc: "System sans" },
  serif: { icon: "file-font", desc: "System serif" },
  mono: { icon: "file-font", desc: "System monospace" },
  rounded: { icon: "file-font", desc: "System rounded" },
  inter: { icon: "file-font", desc: "Inter, bundled" },
  "source-serif": { icon: "file-font", desc: "Source Serif 4, bundled" },
  "jetbrains-mono": { icon: "file-font", desc: "JetBrains Mono, bundled" },
  nunito: { icon: "file-font", desc: "Nunito, bundled" },
};
const alignValues: Record<string, string[]> = {
  paragraph: paraAligns,
};

const commonOptions = (
  blocks: MarBlock[],
): { values: Record<string, unknown>; mixed: Set<string> } => {
  const first = blocks[0]?.options ?? {};
  const values: Record<string, unknown> = { ...first };
  const mixed = new Set<string>();
  if (blocks.length < 2) return { values, mixed };
  for (const key of Object.keys(first)) {
    const shape = typeof first[key];
    if (!blocks.every((b) => key in b.options && typeof b.options[key] === shape)) {
      delete values[key];
      continue;
    }
    if (blocks.every((b) => b.options[key] === first[key])) continue;
    mixed.add(key);
    if (shape !== "boolean") values[key] = "";
  }
  return { values, mixed };
};

const guardedWithin = (doc: MarDocument, ids: BlockId[]): BlockId[] =>
  ids.flatMap((id) => [id, ...descendantIds(doc, id)]).filter((id) => doc.blocks[id]?.kind === "guarded");

export const removeBlocks = (engine: BlockEngine, ids: BlockId[], remove?: Mutator): void => {
  const drop = (doc: MarDocument): MarDocument => ids.reduce((next, id) => removeBlock(next, id), doc);
  const step: Mutator = remove ?? ((doc) => ({ doc: drop(doc), selection: null }));
  const held = guardedWithin(engine.doc.value, ids);
  if (!held.length) {
    engine.dispatch(step);
    return;
  }
  const { deleteGuarded } = engine.config;
  void Promise.all(held.map((id) => deleteGuarded?.(id))).then(() => {
    engine.dispatch(step);
    engine.rewriteHistory(drop);
  });
};

const guardOption = (engine: BlockEngine, blocks: MarBlock[], locked: boolean): BlockOption | null => {
  const { guards, requestGuard, createGuarded, updateGuarded, deleteGuarded } = engine.config;
  const guarded = blocks.length === 1 && blocks[0]?.kind === "guarded" ? blocks[0] : null;
  if (guarded ? !(updateGuarded || deleteGuarded) : locked || !createGuarded) return null;
  if (!(guards?.length || requestGuard)) return null;
  const ids = blocks.map((b) => b.id);
  const drawn = guarded ? guardedDrawn(engine, guarded.id) : null;
  const current = drawn?.guard ?? null;
  const hide = async (guard: MarBlockGuard): Promise<void> => {
    if (guarded) {
      if (!drawn || !updateGuarded) return;
      await updateGuarded(guarded.id, { guard, content: drawn.engine.doc.value });
      putHostData(engine, guarded.id, "guarded", { guard, engine: drawn.engine });
      return;
    }
    if (!createGuarded) return;
    const content = cutBlocks(engine.doc.value, ids);
    const block = makeBlock("guarded");
    if (!(await createGuarded(block.id, guard, content))) return;
    putHostData(engine, block.id, "guarded", { guard, engine: nestedEngine(engine, content) });
    engine.dispatch((doc) => ({ doc: putGuarded(doc, ids, block), selection: null }));
    engine.rewriteHistory((doc) => putGuarded(doc, ids, block));
  };
  const show = async (): Promise<void> => {
    if (!guarded || !deleteGuarded) return;
    const content = await deleteGuarded(guarded.id);
    if (!content) return;
    const doc = normalize(marDocumentFromContent(content, engine.config.contentType ?? "json"));
    engine.dispatch((now) => ({ doc: takeGuarded(now, guarded.id, doc), selection: null }));
    engine.rewriteHistory((entry) => takeGuarded(entry, guarded.id, doc));
  };
  const offered = guards ?? [];
  const choices: BlockOptionChoice[] = offered.map((guard) => ({
    title: guard.label,
    icon: "lock",
    description: guard.description,
    active: current?.id === guard.id,
    run: () => void hide(guard),
  }));
  if (current && !offered.some((guard) => guard.id === current.id))
    choices.push({ title: current.label, icon: "lock", description: current.description, active: true, run: () => {} });
  if (requestGuard)
    choices.push({
      title: "New guard",
      icon: "plus",
      run: () =>
        void requestGuard(current).then((guard) => {
          if (guard) void hide(guard);
        }),
    });
  if (!guarded || deleteGuarded)
    choices.unshift({ title: "Not hidden", icon: "unlock", description: "Everyone who reads the document sees it", active: !current, run: () => void show() });
  return { title: "Hide behind", icon: "lock", description: current?.label ?? "Not hidden", choices };
};

export const getBlockOptions = (
  engine: BlockEngine,
  blockIds: BlockId[],
): BlockOption[] => {
  const blocks = blockIds
    .map((id) => getBlock(engine.doc.value, id))
    .filter((b): b is MarBlock => b !== null);
  const block = blocks[0];
  if (!block) return [];
  const ids = blocks.map((b) => b.id);
  const blockId = block.id;
  const many = blocks.length > 1;
  const merged = commonOptions(blocks);
  const a = merged.values;
  const common = <T,>(read: (b: MarBlock) => T): T | null => {
    const first = read(block);
    return blocks.every((b) => read(b) === first) ? first : null;
  };
  const flag = (key: string, value: boolean): boolean | null =>
    merged.mixed.has(key) ? null : value;
  const everyKind = (kinds: string[]): boolean =>
    blocks.every((b) => kinds.includes(b.kind));
  const removeLabel = many ? `Remove these ${blocks.length} blocks` : "Remove this block";
  const authoring = engine.doc.value.type === "template";
  const deleteAll = (): void => removeBlocks(engine, ids);
  const structurallyLocked = (b: MarBlock): boolean =>
    isBlockLocked(b) || ancestorContentLocked(engine.doc.value, b.id);
  if (
    !authoring &&
    blocks.some((b) => isContentLocked(b) || ancestorContentLocked(engine.doc.value, b.id))
  ) {
    if (blocks.some(structurallyLocked)) return [];
    const guard = guardOption(engine, blocks, true);
    return [
      ...(guard ? [guard] : []),
      {
        title: "Delete",
        icon: "trash",
        description: removeLabel,
        run: deleteAll,
      },
    ];
  }
  const options: BlockOption[] = [];
  const updateAll = (fn: (b: MarBlock) => MarBlock): void =>
    engine.dispatch((doc) => {
      let next = doc;
      for (const id of ids) next = updateBlock(next, id, fn);
      return { doc: next };
    });
  const dispatchAll = (fn: (doc: MarDocument, id: BlockId) => MarDocument): void =>
    engine.dispatch((doc) => {
      let next = doc;
      for (const id of ids) next = fn(next, id);
      return { doc: next };
    });
  const setOption = (patch: Record<string, unknown>): void =>
    updateAll((b) => ({ ...b, options: { ...b.options, ...patch } }));
  const blockText = (): string =>
    Array.isArray(block.content) ? deltaText(block.content) : "";

  const pick = (
    title: string,
    icon: string,
    values: string[],
    current: string,
    apply: (value: string) => void,
    label?: (value: string) => string,
    meta?: Record<string, { icon?: string; desc?: string }>,
  ): BlockOption => ({
    title,
    icon,
    description: meta?.[current]?.desc ?? (label ? label(current) : capitalize(current)),
    choices: values.map((value) => ({
      title: label ? label(value) : capitalize(value),
      icon: meta?.[value]?.icon ?? icon,
      description: meta?.[value]?.desc,
      active: value === current,
      run: () => apply(value),
    })),
  });

  const toggle = (
    title: string,
    icon: string,
    value: boolean | null,
    onLabel: string,
    offLabel: string,
    set: (next: boolean) => void,
  ): BlockOption => ({
    title,
    icon,
    description: value === null ? "" : value ? onLabel : offLabel,
    choices: [
      { title: onLabel, icon: "circle-check", active: value === true, run: () => set(true) },
      { title: offLabel, icon: "minus", active: value === false, run: () => set(false) },
    ],
  });

  const field = (
    title: string,
    icon: string,
    description: string,
    value: string,
    placeholder: string,
    apply: (value: string) => void | Promise<void>,
  ): BlockOption => ({ title, icon, description, input: { value, placeholder, apply } });

  const coordinatesField = (lat: number, lng: number): BlockOption =>
    field("Set coordinates", "map-pin", lat || lng ? `${lat}, ${lng}` : "Latitude and longitude", lat || lng ? `${lat}, ${lng}` : "", "59.9139, 10.7522", (next) => {
      const [nlat, nlng] = next.split(",").map((s) => Number(s.trim()));
      if (nlat !== undefined && nlng !== undefined && !Number.isNaN(nlat) && !Number.isNaN(nlng)) setOption({ lat: nlat, lng: nlng, address: "" });
    });

  const addressField = (current: string, description: string): BlockOption =>
    field("Set address", "search", current || description, current, "Karl Johans gate 1, Oslo", async (next) => {
      if (!next) return;
      const hit = await engine.config.resolveCoordinates?.(next);
      if (hit) setOption({ address: next, lat: hit.lat, lng: hit.lng });
    });

  const mediaField = (
    kind: MarMediaKind,
    title: string,
    current: string,
    key: string,
  ): BlockOption => {
    const request = engine.config.requestMedia;
    const description = current || `No ${kind === "pdf" ? "PDF" : kind} set`;
    if (request) {
      return {
        title,
        icon: "upload",
        description,
        run: async () => {
          const next = await request(kind, current);
          if (next) setOption(getMediaOptions(kind, next));
        },
      };
    }
    return field(title, "link", description, current, "https://", (next) => {
      if (next) setOption({ [key]: next });
    });
  };

  const text = {
    fontFamily: common((b) => sharedText(engine.doc.value, b.id).fontFamily) ?? "",
    fontSize: common((b) => sharedText(engine.doc.value, b.id).fontSize) ?? "",
    lineHeight: common((b) => sharedText(engine.doc.value, b.id).lineHeight) ?? "",
  };
  const setText = (patch: Partial<SharedText>): void =>
    updateAll((b) => ({ ...b, ...patch, inherits: false }));
  const setRecord = (patch: Partial<Pick<MarBlock, "edit" | "read" | "inherits">>): void =>
    updateAll((b) => ({ ...b, ...patch }));

  const sized = (mediaKind: MarMediaKind, between: BlockOption[]): BlockOption[] => {
    const fit = a.fit !== false;
    const height = (a.height as number | null) ?? null;
    return [
      toggle("Scale to fit", "arrows-horizontal", flag("fit", fit), "On", "Off", (next) => setOption({ fit: next })),
      ...between,
      { title: "Taller", icon: "arrow-up", description: "Increase height", run: () => setOption({ height: (height ?? 240) + 40 }) },
      { title: "Shorter", icon: "arrow-down", description: "Decrease height", run: () => setOption({ height: Math.max(80, (height ?? 240) - 40) }) },
      { title: "Reset size", icon: "refresh", description: "Natural height, fit width", run: () => setOption({ height: null, fit: true }) },
      mediaField(mediaKind, `Replace ${mediaKind}`, String(a.src ?? ""), "src"),
    ];
  };

  const framing = (): BlockOption[] => {
    const frame = mediaFrame(a.frame);
    const zoom = zoomOf(frame);
    const focusX = focusOf(frame, "x");
    const focusY = focusOf(frame, "y");
    return [
      pick("Size", "arrows-horizontal", FRAME_SIZES, String(a.size ?? "full"), (v) => setOption({ size: v === "full" ? null : v })),
      pick("Aspect", "square", FRAME_ASPECTS, String(a.aspect ?? "free"), (v) => setOption({ aspect: v === "free" ? null : v })),
      pick("Focus across", "arrows-horizontal", FOCUS_VALUES, String(focusX), (v) => setOption({ frame: frameAt(zoom, Number(v), focusY) }), (v) => FOCUS_X_LABEL[v] ?? v),
      pick("Focus down", "arrow-down", FOCUS_VALUES, String(focusY), (v) => setOption({ frame: frameAt(zoom, focusX, Number(v)) }), (v) => FOCUS_Y_LABEL[v] ?? v),
      pick("Zoom", "search", FRAME_ZOOMS, String(zoom), (v) => setOption({ frame: frameAt(Number(v), focusX, focusY) }), (v) => `${v}x`),
    ];
  };

  const menu: BlockMenuContext = {
    engine, blocks, block, blockId, ids, many, merged, a, options, authoring,
    common, flag, pick, toggle, field, mediaField, coordinatesField, addressField, sized, framing,
    setOption, setRecord, updateAll, dispatchAll, blockText,
    kit: { makeBlock, putBlocks, insertBlock, removeBlock, updateBlock, childBlocks, contentShapeOf, capitalize, fontSizes, fontSizeLabel, FONT_SIZE_META },
  };

  options.push(
    toggle(
      "Inherits",
      "sitemap",
      common((b) => b.inherits),
      "Text from the parent",
      "Text set here",
      (next) => setRecord({ inherits: next }),
    ),
    pick("Font", "file-font", fontFamilies, text.fontFamily, (v) => setText({ fontFamily: v as FontFamily }), (v) => fontFamilyLabel[v] ?? capitalize(v), FONT_FAMILY_META),
    pick("Font size", "text-height", fontSizes, text.fontSize, (v) => setText({ fontSize: v as FontSize }), (v) => fontSizeLabel[v] ?? capitalize(v), FONT_SIZE_META),
    pick("Line height", "text-height", lineHeights, text.lineHeight, (v) => setText({ lineHeight: v as LineHeight }), undefined, LINE_HEIGHT_META),
  );

  if ("align" in a) {
    const align = String(a.align ?? "left");
    const values = common((b) => alignValues[b.kind] ?? ALIGNS) ?? ALIGNS;
    const meta = values === paraAligns ? PARA_ALIGN_META : ALIGN_META;
    options.push(pick("Align", alignIcon(align), values, align, (v) => setOption({ align: v }), undefined, meta));
  }
  if ("width" in a) {
    options.push(pick("Width", "full-width", paraWidths, String(a.width ?? "full"), (v) => setOption({ width: v }), undefined, PARA_WIDTH_META));
  }
  if ("padTop" in a) {
    options.push(pick("Padding top", "arrow-up", paraPadTops, String(a.padTop ?? "none"), (v) => setOption({ padTop: v }), (v) => paraPadLabel[v] ?? capitalize(v), PARA_PT_META));
  }
  for (const hook of pluginMenus()) if (hook.shared && everyKind(hook.kinds)) hook.build(menu);
  if (authoring) {
    options.push(
      pick("Edit mode", "lock", editModes, common((b) => b.edit) ?? "", (v) => setRecord({ edit: v as EditMode }), (v) => editModeLabel[v] ?? v, EDIT_MODE_META),
    );
  }
  const guard = guardOption(engine, blocks, false);
  if (guard) options.push(guard);
  for (const option of options) option.shared = true;
  const sharedCount = options.length;
  const trimKind = (): void => {
    if (!many) return;
    const kind = options.splice(sharedCount);
    options.push(...kind.filter((option) => option.choices?.length));
  };

  if (everyKind(["listItem", "taskItem"])) {
    const listOf = (b: MarBlock): MarBlock | null => {
      const parentId = locate(engine.doc.value, b.id)?.parentId ?? null;
      return parentId ? getBlock(engine.doc.value, parentId) : null;
    };
    const parentKind = common((b) => listOf(b)?.kind ?? "") ?? "";
    const listStyle = common((b) => String(listOf(b)?.options.listStyle ?? "decimal")) ?? "";
    const convert = (kind: string, style?: string): void =>
      dispatchAll((doc, id) => setListType(doc, id, kind, style).doc);
    options.push({
      title: "List type",
      icon: "list",
      description: "Convert from here down",
      choices: [
        { title: "Bulleted", icon: "list", description: "Bullet points", active: parentKind === "bulletList", run: () => convert("bulletList") },
        { title: "Numbered", icon: "list", description: "Numbered list", active: parentKind === "orderedList", run: () => convert("orderedList") },
        { title: "Task", icon: "check-square", description: "Checkboxes", active: parentKind === "taskList", run: () => convert("taskList") },
      ],
    });
    if (parentKind === "orderedList") {
      options.push(
        pick(
          "Format",
          "sort",
          orderedListStyles,
          listStyle,
          (v) => convert("orderedList", v),
          (v) => v,
          ORDERED_META,
        ),
      );
    }
    trimKind();
    options.push({
      title: "Delete",
      icon: "trash",
      description: many ? `Remove these ${blocks.length} items` : "Remove this item",
      run: deleteAll,
    });
    return options;
  }

  switch (everyKind([block.kind]) ? block.kind : "") {
    case "paragraph": {
      options.push(
        pick("Wrap", "menu", paraWraps, String(a.wrap ?? "wrap"), (v) => setOption({ wrap: v }), (v) => (v === "nowrap" ? "No wrap" : capitalize(v)), PARA_WRAP_META),
      );
      break;
    }
    case "code": {
      options.push(field("Caption", "menu", String(a.caption ?? "") || "Text under the code", String(a.caption ?? ""), "What this shows", (next) => setOption({ caption: next })));
      if (a.language !== "mermaid") {
        options.push(
          pick("Language", "code", LANGUAGES, String(a.language ?? "plaintext"), (v) => setOption({ language: v }), (v) => v),
        );
      }
      options.push(
        toggle("Line numbers", "hashtag", flag("lineNumbers", a.lineNumbers !== false), "Shown", "Hidden", (next) => setOption({ lineNumbers: next })),
        toggle("Overflow", "arrows-horizontal", flag("lineWrap", a.lineWrap !== true), "Scroll", "Wrap", (next) => setOption({ lineWrap: !next })),
      );
      options.push({
        title: "Copy code",
        icon: "copy",
        description: "Copy block contents",
        run: () => {
          const text = blockText();
          if (text && typeof navigator !== "undefined") void navigator.clipboard?.writeText(text);
        },
      });
      break;
    }
    case "html": {
      const source = a.source === true;
      options.push(
        {
          title: source ? "Rendered" : "HTML source",
          icon: source ? "newspaper" : "code",
          description: source ? "Show the rendered output" : "Show the HTML markup",
          run: () => setOption({ source: !source }),
        },
        {
          title: "Copy HTML",
          icon: "copy",
          description: "Copy the markup",
          run: () => {
            const text = String(a.html ?? "");
            if (text && typeof navigator !== "undefined") void navigator.clipboard?.writeText(text);
          },
        },
      );
      break;
    }
    case "blockquote": {
      options.push(
        field("Author", "menu", String(a.author ?? "") || "Who said it", String(a.author ?? ""), "Ada Lovelace", (next) => setOption({ author: next })),
        field("Role", "menu", String(a.role ?? "") || "Their role", String(a.role ?? ""), "Engineer", (next) => setOption({ role: next })),
      );
      options.push(
        pick("Style", "palette", quoteVariants, String(a.variant ?? "default"), (v) => setOption({ variant: v }), undefined, QUOTE_VARIANT_META),
        pick("Size", "text-height", quoteSizes, String(a.size ?? "md"), (v) => setOption({ size: v }), (v) => v.toUpperCase(), QUOTE_SIZE_META),
      );
      break;
    }
    case "orderedList": {
      options.push(
        pick("Format", "sort", orderedListStyles, String(a.listStyle ?? "decimal"), (v) => setOption({ listStyle: v }), (v) => v, ORDERED_META),
      );
      break;
    }
    case "heading": {
      const collapsed = !!a.collapsed;
      const mixedLevel = merged.mixed.has("level");
      const level = Number(a.level ?? 1) || 1;
      const numbering = engine.numbering.value;
      const topIds = engine.doc.value.root;
      const myIdx = topIds.indexOf(blockId);
      const startIdx = numbering.startId ? topIds.indexOf(numbering.startId) : 0;
      const numbered = numbering.enabled && myIdx >= 0 && myIdx >= startIdx && level >= numbering.startLevel;
      options.push({
        title: "Level",
        icon: `heading-${level}`,
        description: mixedLevel ? "" : `Heading ${level}`,
        choices: [1, 2, 3, 4].map((l) => ({
          title: `Heading ${l}`,
          icon: `heading-${l}`,
          description: ["Largest", "Large", "Medium", "Small"][l - 1],
          active: !mixedLevel && l === level,
          run: () => dispatchAll((doc, id) => setBlockKind(doc, id, "heading", { level: l }).doc),
        })),
      });
      options.push(
        toggle("Section", collapsed ? "chevron-right" : "chevron-down", flag("collapsed", collapsed), "Collapsed", "Expanded", (next) => setOption({ collapsed: next })),
      );
      if (!many) {
        options.push(
          toggle("Numbering", "hashtag", numbered, "Numbered from here", "Not numbered",
            (next) => (next ? engine.setNumbering(true, level, blockId) : engine.setNumbering(false, numbering.startLevel, null))),
        );
      }
      break;
    }
    case "image": {
      options.push(
        field("Caption", "menu", String(a.caption ?? "") || "Text under the picture", String(a.caption ?? ""), "What this shows", (next) => setOption({ caption: next })),
        field("Alt text", "menu", String(a.alt ?? "") || "Read aloud in place of the picture", String(a.alt ?? ""), "A chart of the results", (next) => setOption({ alt: next })),
      );
      const cropped = Number(a.cropX ?? 0) !== 0 || Number(a.cropY ?? 0) !== 0 || Number(a.cropScale ?? 1) !== 1;
      options.push(
        ...sized("image", [
          pick("Content fit", "expand", OBJECT_FITS, String(a.objectFit ?? "cover"), (v) => setOption({ objectFit: v }), undefined, FIT_META),
          ...framing(),
          ...(cropped
            ? [{ title: "Reset crop", icon: "refresh", description: "Clear pan and zoom", run: () => setOption({ cropX: 0, cropY: 0, cropScale: 1 }) }]
            : []),
        ]),
      );
      break;
    }
    case "table": {
      const fullWidth = !!a.fullWidth;
      const textAlign = String(a.textAlign ?? "left");
      options.push(
        toggle("Full width", "arrows-horizontal", flag("fullWidth", fullWidth), "On", "Off", (next) => setOption({ fullWidth: next })),
        pick("Text align", alignIcon(textAlign), ALIGNS, textAlign, (v) => setOption({ textAlign: v }), undefined, ALIGN_META),
      );
      break;
    }
    default:
      for (const hook of pluginMenus()) {
        if (!hook.shared && !hook.group && everyKind([block.kind]) && hook.kinds.includes(block.kind)) hook.build(menu);
      }
      break;
  }

  if (blocks.every((b) => readsAsLink(b.kind))) {
    options.push(
      pick(
        "Read view",
        "search",
        ["link", "icon", "hidden"],
        String(a.readonlyDisplay ?? "link"),
        (v) => setOption({ readonlyDisplay: v }),
        (v) => (v === "link" ? "Link" : v === "icon" ? "Icon and name" : "Hidden"),
        {
          link: { icon: "link", desc: "Show as a link" },
          icon: { icon: "file", desc: "Icon and name" },
          hidden: { icon: "minus", desc: "Hide in read view" },
        },
      ),
    );
  }

  for (const hook of pluginMenus()) if (hook.group && everyKind(hook.kinds)) hook.build(menu);
  trimKind();

  if (authoring) {
    options.push({
      title: "Delete",
      icon: "trash",
      description: removeLabel,
      run: deleteAll,
    });
    return options;
  }

  if (blocks.some(structurallyLocked)) {
    options.push({
      title: "Locked",
      icon: "lock",
      description: "Locked by the template",
    });
    return options;
  }

  options.push({
    title: "Delete",
    icon: "trash",
    description: removeLabel,
    run: deleteAll,
  });
  return options;
};
