import { createBlockEngine, type BlockEngine, type CollabBinding } from "./BlockEngine";
import type { EditorConfig, SlashMenu } from "./config";
import type { MarDocument } from "../model/types";
import { resolveSlashCommands } from "../commands/slashCommands";
import type { RemotePeer } from "../collab/peers";
import type { Signal } from "./signal";
import { mentionDeclared } from "../serialize/htmlSerialize";
import { createOverlays, type OverlayTarget } from "../interaction/overlays";
import type { Overlays } from "../render/overlayHost";
import type { EditorOverlay } from "./config";

export interface CreateBlockEditorOptions extends Omit<EditorConfig, "slashCommands"> {
  slashCommands?: SlashMenu;
  content?: MarDocument | string;
  editable?: boolean;
}

export const createBlockEditor = (opts: CreateBlockEditorOptions = {}) => {
  const { content, editable, slashCommands, ...config } = opts;
  return createBlockEngine(content ?? "", { ...config, slashCommands: resolveSlashCommands(slashCommands) }, editable ?? true);
};

export interface MountedCollab extends CollabBinding {
  peers: Signal<RemotePeer[]>;
  destroy: () => void;
}

export interface MountedEngineOptions extends CreateBlockEditorOptions {
  engine?: BlockEngine | null;
  collab?: (engine: BlockEngine) => MountedCollab;
  overlayTo?: OverlayTarget;
}

export interface MountedEngine {
  engine: BlockEngine;
  binding: MountedCollab | null;
  hosted: boolean;
  overlays: Overlays<EditorOverlay> | null;
  overlayTo: OverlayTarget;
  destroy: () => void;
}

const mountedConfig = (opts: MountedEngineOptions, overlays: Overlays<EditorOverlay> | null): EditorConfig => {
  const { engine: _engine, collab: _collab, content: _content, editable: _editable, overlayTo: _overlayTo, ...config } = opts;
  const { searchMentions, mentionTypes, onOpenMention } = config;
  return {
    ...config,
    slashCommands: resolveSlashCommands(config.slashCommands),
    onOpenOverlay: config.onOpenOverlay ?? overlays?.open,
    onCloseOverlay: config.onOpenOverlay ? config.onCloseOverlay : overlays?.close,
    searchMentions: searchMentions
      ? async (query) => (await searchMentions(query)).filter((m) => mentionDeclared(m.type, mentionTypes))
      : undefined,
    onOpenMention: (mention) => {
      if (!mentionDeclared(mention.type, mentionTypes)) return;
      onOpenMention?.(mention);
    },
  };
};

export const createMountedEngine = (opts: MountedEngineOptions): MountedEngine => {
  if (opts.engine) return { engine: opts.engine, binding: null, hosted: true, overlays: null, overlayTo: null, destroy: () => {} };
  const mounted: MountedEngine = {
    engine: null as unknown as BlockEngine,
    binding: null,
    hosted: false,
    overlays: null,
    overlayTo: opts.overlayTo,
    destroy: () => {
      mounted.binding?.destroy();
      mounted.overlays?.destroy();
    },
  };
  mounted.overlays = createOverlays(() => mounted.overlayTo);
  mounted.engine = createBlockEngine(opts.content ?? "", mountedConfig(opts, mounted.overlays), opts.editable ?? true);
  mounted.binding = opts.collab ? opts.collab(mounted.engine) : null;
  return mounted;
};

export const updateMountedEngine = (mounted: MountedEngine, opts: MountedEngineOptions): void => {
  if (mounted.hosted) return;
  mounted.overlayTo = opts.overlayTo;
  Object.assign(mounted.engine.config, mountedConfig(opts, mounted.overlays));
};
