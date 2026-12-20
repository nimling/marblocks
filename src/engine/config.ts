import type { BlockEngine } from "./BlockEngine";
import type { EditMode, MarDocument } from "../model/types";
import type { MarMediaAsset, MarMediaKind } from "../types/media.types";
import type { MarArticleBlockRef, MarBlockGuard } from "../types/marBlockEditor.types";
import type { BlockOption } from "../interaction/blockOptions";
import type {
  MentionCardOverlay,
  OverlayAnchorRect,
  OverlayBase,
  ReaderConfig,
  TooltipOverlay,
} from "../reader/config";

export type {
  CountdownLabels,
  MentionCardOverlay,
  MentionCardProps,
  OverlayAnchor,
  OverlayAnchorRect,
  OverlayBase,
  OverlayPlacement,
  PollData,
  TooltipOverlay,
} from "../reader/config";

export interface BlockMenuOverlay extends OverlayBase {
  type: "blockMenu";
  props: { options: BlockOption[]; count?: number };
  on: { close: () => void };
}

export interface SuggestItem {
  title: string;
  icon: string;
  description?: string;
}

export interface SuggestState {
  items: SuggestItem[];
  selectedIndex: number;
  loading: boolean;
}

export interface SlashMenuOverlay extends OverlayBase {
  type: "slashMenu";
  props: { state: SuggestState; subscribe: (listener: () => void) => () => void };
  on: {
    select: (index: number) => void;
    "update:selectedIndex": (index: number) => void;
  };
}

export type EditorOverlay =
  | TooltipOverlay
  | MentionCardOverlay
  | BlockMenuOverlay
  | SlashMenuOverlay;

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface SlashCommandCtx {
  engine: BlockEngine;
  blockId: string;
}

export interface SlashCommand {
  title: string;
  icon: string;
  description?: string;
  keywords?: string[];
  requires?: (keyof EditorConfig)[];
  run: (ctx: SlashCommandCtx) => void;
}

/** What a slash command that builds its options when it runs is handed besides the engine. */
export interface SlashKit {
  descendantIds: (doc: MarDocument, id: string) => string[];
}

export interface SlashCommandSpec {
  title: string;
  kind: string;
  /** The options of the new block, or a function of where it goes. */
  options?: Record<string, unknown> | ((ctx: SlashCommandCtx, kit: SlashKit) => Record<string, unknown>);
  /** The edit mode the new block starts in. */
  edit?: EditMode;
  /** Put the block in with an empty paragraph inside it, as a layout block is. */
  layout?: boolean;
  /** Ask the host for a media asset first, as `requestMedia`, and put the block in with it. */
  media?: boolean;
  icon?: string;
  description?: string;
  keywords?: string[];
  requires?: (keyof EditorConfig)[];
}

export type SlashEntry = string | SlashCommandSpec | SlashCommand;

export interface SlashMenuSpec {
  include?: string[];
  exclude?: string[];
  add?: SlashEntry[];
}

export type SlashMenu = SlashEntry[] | SlashMenuSpec;

export interface BlockOptionsSpec {
  exclude?: string[];
  extend?: (options: BlockOption[], scope: { engine: BlockEngine; blockIds: string[] }) => BlockOption[];
}

export interface MentionItem {
  id: string;
  label: string;
  icon?: string;
  image?: string;
  type?: string;
  href?: string;
  preview?: string;
}

export interface PageRef {
  assetId: string;
  label?: string;
  icon?: string;
}

export interface AssetRef {
  id: string;
  url: string;
  name: string;
  mimeType?: string;
}

export interface PollRef {
  id: string;
}

export interface EditorConfig extends ReaderConfig {
  placeholder?: string;
  /** The format copied text is written in and pasted text is read in. Registered by the host; `markdown` by default, and left to the browser when none is registered. */
  clipboardFormat?: string;
  onUpdate?: (value: string) => void;
  onCharDiff?: (delta: number) => void;
  slashCommands?: SlashCommand[];
  blockOptions?: BlockOptionsSpec;
  searchMentions?: (query: string) => Promise<MentionItem[]>;
  searchPages?: (query: string) => Promise<PageRef[]>;
  createPageBlock?: (name: string) => Promise<PageRef | null>;
  searchArticles?: (query: string) => Promise<MarArticleBlockRef[]>;
  requestMedia?: (
    kind: MarMediaKind,
    current?: string,
  ) => Promise<MarMediaAsset | null>;
  uploadFile?: (file: File, documentId?: string) => Promise<AssetRef>;
  createPoll?: (question: string, options: string[]) => Promise<PollRef | null>;
  updatePoll?: (
    pollId: string,
    patch: { question?: string; options?: string[] },
  ) => Promise<void>;
  requestDate?: (
    current: Date | null,
    anchor?: OverlayAnchorRect,
  ) => Promise<Date | null | undefined>;
  resolveCoordinates?: (address: string) => Promise<Coordinates | null>;
  guards?: MarBlockGuard[];
  requestGuard?: (current: MarBlockGuard | null) => Promise<MarBlockGuard | null>;
  createGuarded?: (blockId: string, guard: MarBlockGuard, content: MarDocument) => Promise<boolean>;
  updateGuarded?: (blockId: string, patch: { guard: MarBlockGuard; content: MarDocument }) => Promise<void>;
  deleteGuarded?: (blockId: string) => Promise<MarDocument | string | null>;
  onOpenOverlay?: (overlay: EditorOverlay) => void;
  onCloseOverlay?: (id: string) => void;
  onNotify?: (
    severity: "success",
    summary: string,
    detail?: string,
    timeoutMs?: number,
  ) => void;
  onRenamePageBlock?: (assetId: string, label: string) => void;
  onCreatePageBlock?: (assetId: string) => void;
}
