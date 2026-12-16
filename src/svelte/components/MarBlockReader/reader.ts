import { getContext, setContext } from "svelte";
import type { BlockEngine } from "@/engine/BlockEngine";
import type { EditorConfig } from "@/engine/config";
import type { MarDocument } from "@/model/types";
import type { HeadingNumbering } from "@/render/nodeProps";
import type {
  MarBlockGuard,
  MarBlockLinkPreview,
  MarCountdownLabels,
  MarPollData,
} from "@/types/marBlockEditor.types";

export interface MarBlockReaderMention {
  id: string;
  type: string;
  href: string;
}

export interface BlockReaderContext {
  readonly engine: BlockEngine;
  readonly doc: MarDocument;
  readonly numbering: HeadingNumbering;
  readonly mentionTypes: string[] | undefined;
  readonly openAsset: ((assetId: string) => void) | undefined;
  readonly resolveLinkPreview: ((url: string) => Promise<MarBlockLinkPreview>) | undefined;
  readonly resolvePoll: ((pollId: string) => Promise<MarPollData>) | undefined;
  readonly votePoll: ((pollId: string, optionIndex: number) => Promise<MarPollData>) | undefined;
  readonly countdownLabels: MarCountdownLabels | undefined;
  readonly audioSocketUrl: string | undefined;
  readonly createAudioSocket: (() => WebSocket) | undefined;
  readonly resolveWeather: EditorConfig["resolveWeather"];
  readonly readonlyDisplay: EditorConfig["readonlyDisplay"];
  readonly guards: MarBlockGuard[] | undefined;
  openMention: (mention: MarBlockReaderMention) => void;
  openPageBlock: (assetId: string) => void;
  openRecording: (recId: string) => void;
  update: (id: string, patch: Record<string, unknown>) => void;
}

const KEY = Symbol("marBlockReader");

export const setReaderContext = (context: BlockReaderContext): void => {
  setContext(KEY, context);
};

export const readerContext = (): BlockReaderContext => getContext<BlockReaderContext>(KEY);
