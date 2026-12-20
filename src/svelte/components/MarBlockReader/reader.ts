import { getContext, setContext } from "svelte";
import type { ReaderEngine } from "@/reader/engine";
import type { ReaderConfig } from "@/reader/config";
import type { MarDocument } from "@/model/types";
import type { HeadingNumbering } from "@/render/nodeProps";
import type {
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
  readonly engine: ReaderEngine;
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
  readonly resolveWeather: ReaderConfig["resolveWeather"];
  readonly readonlyDisplay: ReaderConfig["readonlyDisplay"];
  openMention: (mention: MarBlockReaderMention) => void;
  openPageBlock: (assetId: string) => void;
  openRecording: (recId: string) => void;
  update: (id: string, patch: Record<string, unknown>) => void;
}

const KEY = Symbol.for("marblocks.blockReader");

export const setReaderContext = (context: BlockReaderContext): void => {
  setContext(KEY, context);
};

export const readerContext = (): BlockReaderContext => getContext<BlockReaderContext>(KEY);
