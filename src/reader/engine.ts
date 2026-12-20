import { batch, signal, type Signal } from "../engine/signal";
import type { MarDocument } from "../model/types";
import { normalize } from "../model/normalize";
import { marDocumentFromContent, marDocumentToContent } from "../serialize/json";
import type { ReaderConfig } from "./config";

export interface HeadingNumberingState {
  enabled: boolean;
  startLevel: number;
  startId: string | null;
}

/** What the reader draws a document from: the document, its heading numbering and the host's config. A full editor engine satisfies it too. */
export interface ReaderEngine {
  doc: Signal<MarDocument>;
  numbering: Signal<HeadingNumberingState>;
  redraw: Signal<number>;
  config: ReaderConfig;
  setContent: (value: MarDocument | string) => void;
  setNumbering: (enabled: boolean, startLevel: number, startId?: string | null) => void;
  applyRemoteDoc: (doc: MarDocument) => void;
  getValue: () => string;
}

export const createReaderEngine = (initial: MarDocument | string, config: ReaderConfig = {}): ReaderEngine => {
  const settle = (doc: MarDocument): MarDocument => normalize(config.type ? { ...doc, type: config.type } : doc);
  const parse = (value: MarDocument | string): MarDocument =>
    settle(marDocumentFromContent(value, config.contentType ?? "json"));
  const doc = signal<MarDocument>(parse(initial));
  const numbering = signal<HeadingNumberingState>({ enabled: false, startLevel: 2, startId: null });
  const redraw = signal(0);
  const put = (next: MarDocument): void => {
    batch(() => {
      doc.value = next;
      doc.trigger();
    });
  };
  return {
    doc,
    numbering,
    redraw,
    config,
    setContent: (value) => put(parse(value)),
    setNumbering: (enabled, startLevel, startId = null) => {
      numbering.value = { enabled, startLevel, startId };
    },
    applyRemoteDoc: (next) => put(settle(next)),
    getValue: () => marDocumentToContent(doc.value, config.contentType ?? "json"),
  };
};
