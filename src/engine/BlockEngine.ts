import { batch, signal, type Signal } from "./signal";
import type { BlockId, MarDocument, Selection } from "../model/types";
import { marDocumentToHtml } from "../serialize/htmlSerialize";
import { marDocumentToMarkdown } from "../serialize/markdown";
import { marDocumentFromContent } from "../serialize/json";
import { marDocumentToYaml } from "../serialize/yaml";
import { normalize } from "../model/normalize";
import { deltaText } from "../model/delta";
import { childIds } from "../model/tree";
import type { EditorConfig } from "./config";
import {
  createHistory,
  record,
  redo as redoHistory,
  rewriteHistory as rewriteEntries,
  undo as undoHistory,
  type HistoryEntry,
} from "./history";

export interface DispatchMeta {
  addToHistory?: boolean;
  coalesce?: boolean;
  emit?: boolean;
}

export type Mutator = (
  doc: MarDocument,
  selection: Selection | null,
) => { doc: MarDocument; selection?: Selection | null };

export interface CollabBinding {
  onLocalChange: (nextDoc: MarDocument) => void;
  onSelectionChange: (selection: Selection | null) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clearHistory?: () => void;
}

export interface BlockEngine {
  doc: Signal<MarDocument>;
  selection: Signal<Selection | null>;
  editable: Signal<boolean>;
  config: EditorConfig;
  numbering: Signal<{ enabled: boolean; startLevel: number; startId: string | null }>;
  redraw: Signal<number>;
  dispatch: (mutator: Mutator, meta?: DispatchMeta) => void;
  setSelection: (selection: Selection | null) => void;
  setContent: (value: MarDocument | string, emit?: boolean) => void;
  setEditable: (value: boolean) => void;
  setNumbering: (enabled: boolean, startLevel: number, startId?: string | null) => void;
  currentBlockId: () => BlockId | null;
  getValue: () => string;
  getJSON: () => string;
  getYAML: () => string;
  getHTML: () => string;
  getMarkdown: () => string;
  getText: () => string;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  rewriteHistory: (change: (doc: MarDocument) => MarDocument) => void;
  attachCollab: (binding: CollabBinding) => void;
  detachCollab: () => void;
  applyRemoteDoc: (doc: MarDocument, selection?: Selection | null) => void;
}

const textOfDoc = (doc: MarDocument): string => {
  let out = "";
  const walk = (ids: BlockId[]): void => {
    for (const id of ids) {
      const block = doc.blocks[id];
      if (!block) continue;
      if (Array.isArray(block.content)) out += `${deltaText(block.content)}\n`;
      else walk(childIds(block));
    }
  };
  walk(doc.root);
  return out;
};

export const createBlockEngine = (
  initialValue: MarDocument | string,
  config: EditorConfig = {},
  editable = true,
): BlockEngine => {
  const contentType = config.contentType ?? "json";
  const settle = (doc: MarDocument): MarDocument =>
    normalize(config.type ? { ...doc, type: config.type } : doc);
  const parse = (value: MarDocument | string): MarDocument => settle(marDocumentFromContent(value, contentType));
  const serialize = (d: MarDocument): string => {
    if (contentType === "markdown") return marDocumentToMarkdown(d);
    if (contentType === "html") return marDocumentToHtml(d);
    if (contentType === "yaml") return marDocumentToYaml(d);
    return JSON.stringify(d);
  };

  const doc = signal<MarDocument>(parse(initialValue));
  const selection = signal<Selection | null>(null);
  const editableRef = signal(editable);
  const numbering = signal<{ enabled: boolean; startLevel: number; startId: string | null }>({
    enabled: false,
    startLevel: 2,
    startId: null,
  });
  const redraw = signal(0);
  const history = createHistory();
  let collab: CollabBinding | null = null;
  let lastEmitted = serialize(doc.value);
  let lastCharCount = textOfDoc(doc.value).length;

  const emit = (): void => {
    const value = serialize(doc.value);
    if (value === lastEmitted) return;
    lastEmitted = value;
    config.onUpdate?.(value);
    const count = textOfDoc(doc.value).length;
    if (count !== lastCharCount) {
      config.onCharDiff?.(count - lastCharCount);
      lastCharCount = count;
    }
  };

  const dispatch: BlockEngine["dispatch"] = (mutator, meta = {}) => {
    const prev: HistoryEntry = { doc: doc.value, selection: selection.value };
    const result = mutator(doc.value, selection.value);
    const nextDoc = settle(result.doc);
    if (!collab && meta.addToHistory !== false) {
      record(history, prev, Date.now(), meta.coalesce === true);
    }
    batch(() => {
      doc.value = nextDoc;
      if (result.selection !== undefined) selection.value = result.selection;
      doc.trigger();
    });
    collab?.onLocalChange(nextDoc);
    if (meta.emit !== false) emit();
  };

  const setSelection: BlockEngine["setSelection"] = (next) => {
    batch(() => {
      selection.value = next;
      selection.trigger();
    });
    collab?.onSelectionChange(next);
  };

  const setContent: BlockEngine["setContent"] = (value, doEmit = false) => {
    if (collab) return;
    batch(() => {
      doc.value = parse(value);
      selection.value = null;
      doc.trigger();
    });
    lastEmitted = serialize(doc.value);
    history.past = [];
    history.future = [];
    if (doEmit) emit();
  };

  const applyRemoteDoc: BlockEngine["applyRemoteDoc"] = (remoteDoc, nextSelection) => {
    batch(() => {
      doc.value = settle(remoteDoc);
      if (nextSelection !== undefined) selection.value = nextSelection;
      doc.trigger();
    });
    emit();
  };

  const restore = (entry: HistoryEntry | null): void => {
    if (!entry) return;
    batch(() => {
      doc.value = entry.doc;
      selection.value = entry.selection;
      doc.trigger();
    });
    emit();
  };

  const currentBlockId = (): BlockId | null => {
    const sel = selection.value;
    if (!sel) return null;
    if (sel.kind === "text") return sel.head.blockId;
    if (sel.kind === "node") return sel.blockId;
    return sel.ids[sel.ids.length - 1] ?? null;
  };

  return {
    doc,
    selection,
    editable: editableRef,
    config,
    numbering,
    redraw,
    setNumbering: (enabled, startLevel, startId = null) => {
      numbering.value = { enabled, startLevel, startId };
    },
    dispatch,
    setSelection,
    setContent,
    setEditable: (value) => {
      editableRef.value = value;
    },
    currentBlockId,
    getValue: () => serialize(doc.value),
    getJSON: () => JSON.stringify(doc.value),
    getYAML: () => marDocumentToYaml(doc.value),
    getHTML: () => marDocumentToHtml(doc.value),
    getMarkdown: () => marDocumentToMarkdown(doc.value),
    getText: () => textOfDoc(doc.value),
    undo: () => {
      if (collab) {
        collab.undo();
        return;
      }
      restore(undoHistory(history, { doc: doc.value, selection: selection.value }));
    },
    redo: () => {
      if (collab) {
        collab.redo();
        return;
      }
      restore(redoHistory(history, { doc: doc.value, selection: selection.value }));
    },
    canUndo: () => (collab ? collab.canUndo() : history.past.length > 0),
    canRedo: () => (collab ? collab.canRedo() : history.future.length > 0),
    rewriteHistory: (change) => {
      rewriteEntries(history, change);
      collab?.clearHistory?.();
    },
    attachCollab: (binding) => {
      collab = binding;
      history.past = [];
      history.future = [];
    },
    detachCollab: () => {
      collab = null;
    },
    applyRemoteDoc,
  };
};
