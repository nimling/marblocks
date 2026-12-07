import type * as Y from "yjs";
import { createBlockEngine, type BlockEngine } from "./BlockEngine";
import type { EditorConfig } from "./config";
import type { MarDocument } from "../model/types";
import { marBlockEditorDefaultCommands } from "../commands/slashCommands";
import { createYBinding, type YBinding } from "../collab/yBinding";
import type { CollabProvider, CollabUser } from "../collab/provider";
import { mentionDeclared } from "../serialize/htmlSerialize";

export interface CreateBlockEditorOptions extends EditorConfig {
  content?: MarDocument | string;
  editable?: boolean;
}

export const createBlockEditor = (opts: CreateBlockEditorOptions = {}) => {
  const { content, editable, ...config } = opts;
  if (!config.slashCommands) config.slashCommands = marBlockEditorDefaultCommands;
  return createBlockEngine(content ?? "", config, editable ?? true);
};

export interface MountedEngineOptions extends CreateBlockEditorOptions {
  engine?: BlockEngine | null;
  ydoc?: Y.Doc;
  provider?: CollabProvider | null;
  collabField?: string;
  user?: CollabUser;
}

export interface MountedEngine {
  engine: BlockEngine;
  binding: YBinding | null;
  hosted: boolean;
  destroy: () => void;
}

const mountedConfig = (opts: MountedEngineOptions): EditorConfig => {
  const { engine: _engine, ydoc: _ydoc, provider: _provider, collabField: _field, user: _user, content: _content, editable: _editable, ...config } = opts;
  const { searchMentions, mentionTypes, onOpenMention } = config;
  return {
    ...config,
    slashCommands: config.slashCommands ?? marBlockEditorDefaultCommands,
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
  if (opts.engine) return { engine: opts.engine, binding: null, hosted: true, destroy: () => {} };
  const engine = createBlockEngine(opts.content ?? "", mountedConfig(opts), opts.editable ?? true);
  const binding = opts.ydoc
    ? createYBinding(engine, {
        ydoc: opts.ydoc,
        field: opts.collabField ?? "default",
        provider: opts.provider ?? null,
        user: opts.user,
      })
    : null;
  return { engine, binding, hosted: false, destroy: () => binding?.destroy() };
};

export const updateMountedEngine = (mounted: MountedEngine, opts: MountedEngineOptions): void => {
  if (mounted.hosted) return;
  Object.assign(mounted.engine.config, mountedConfig(opts));
};
