import type { MarDocument } from "../model/types";
import { mentionDeclared } from "../render/inline";
import type { OverlayTarget } from "../render/overlayHost";
import type { ReaderConfig, ReaderOverlay } from "./config";
import { createReaderEngine, type ReaderEngine } from "./engine";
import { createReaderOverlays } from "./overlays";
import type { Overlays } from "../render/overlayHost";

export interface MountedReaderOptions extends ReaderConfig {
  content?: MarDocument | string;
  engine?: ReaderEngine | null;
  overlayTo?: OverlayTarget;
}

export interface MountedReader {
  engine: ReaderEngine;
  hosted: boolean;
  overlays: Overlays<ReaderOverlay> | null;
  overlayTo: OverlayTarget;
  destroy: () => void;
}

const mountedConfig = (opts: MountedReaderOptions, overlays: Overlays<ReaderOverlay> | null): ReaderConfig => {
  const { engine: _engine, content: _content, overlayTo: _overlayTo, ...config } = opts;
  const { mentionTypes, onOpenMention } = config;
  return {
    ...config,
    onOpenOverlay: config.onOpenOverlay ?? overlays?.open,
    onCloseOverlay: config.onOpenOverlay ? config.onCloseOverlay : overlays?.close,
    onOpenMention: (mention) => {
      if (!mentionDeclared(mention.type, mentionTypes)) return;
      onOpenMention?.(mention);
    },
  };
};

export const createMountedReader = (opts: MountedReaderOptions): MountedReader => {
  if (opts.engine) return { engine: opts.engine, hosted: true, overlays: null, overlayTo: null, destroy: () => {} };
  const mounted: MountedReader = {
    engine: null as unknown as ReaderEngine,
    hosted: false,
    overlays: null,
    overlayTo: opts.overlayTo,
    destroy: () => mounted.overlays?.destroy(),
  };
  mounted.overlays = createReaderOverlays(() => mounted.overlayTo);
  mounted.engine = createReaderEngine(opts.content ?? "", mountedConfig(opts, mounted.overlays));
  return mounted;
};

export const updateMountedReader = (mounted: MountedReader, opts: MountedReaderOptions): void => {
  if (mounted.hosted) return;
  mounted.overlayTo = opts.overlayTo;
  Object.assign(mounted.engine.config, mountedConfig(opts, mounted.overlays));
};
