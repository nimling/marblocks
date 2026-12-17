import type { BlockEngine } from "./BlockEngine";
import type { MarContentType, MarDocument, MarDocumentType } from "../model/types";
import type { MarMediaAsset, MarMediaKind } from "../types/media.types";
import type { MarArticleBlockRef, MarBlockGuard, MarGuardedBlock } from "../types/marBlockEditor.types";
import type { BlockOption } from "../interaction/blockOptions";

export interface OverlayAnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export type OverlayAnchor =
  | HTMLElement
  | OverlayAnchorRect
  | (() => DOMRect | OverlayAnchorRect | null);

export interface OverlayPlacement {
  side: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
}

export interface OverlayBase {
  id: string;
  anchor: OverlayAnchor;
  placement: OverlayPlacement;
  backdrop?: "none" | "invisible";
  dismissOnEscape?: boolean;
}

export interface TooltipOverlay extends OverlayBase {
  type: "tooltip";
  props: { text: string };
}

export interface MentionCardProps {
  image: string;
  title: string;
  description: string;
  type: string;
  icon: string;
  clickable: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onNavigate: () => void;
  onMore: (anchor: HTMLElement) => void;
  onDragStart?: (ev: PointerEvent) => void;
}

export interface MentionCardOverlay extends OverlayBase {
  type: "mentionCard";
  props: MentionCardProps;
}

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

export interface SlashCommandSpec {
  title: string;
  kind: string;
  options?: Record<string, unknown>;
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

export interface PollData {
  question: string;
  options: string[];
  votes: number[];
  userVoteIndex: number | null;
  status: string;
}

export interface CountdownLabels {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
}

export interface EditorConfig {
  contentType?: MarContentType;
  type?: MarDocumentType;
  placeholder?: string;
  onUpdate?: (value: string) => void;
  onCharDiff?: (delta: number) => void;
  slashCommands?: SlashCommand[];
  blockOptions?: BlockOptionsSpec;
  searchMentions?: (query: string) => Promise<MentionItem[]>;
  mentionTypes?: string[];
  searchPages?: (query: string) => Promise<PageRef[]>;
  createPageBlock?: (name: string) => Promise<PageRef | null>;
  searchArticles?: (query: string) => Promise<MarArticleBlockRef[]>;
  resolveArticle?: (articleId: string) => Promise<MarArticleBlockRef>;
  requestMedia?: (
    kind: MarMediaKind,
    current?: string,
  ) => Promise<MarMediaAsset | null>;
  uploadFile?: (file: File, documentId?: string) => Promise<AssetRef>;
  openAsset?: (assetId: string) => void;
  resolveLinkPreview?: (url: string) => Promise<Record<string, unknown>>;
  audioSocketUrl?: string;
  createAudioSocket?: () => WebSocket;
  createPoll?: (question: string, options: string[]) => Promise<PollRef | null>;
  resolvePoll?: (pollId: string) => Promise<PollData>;
  votePoll?: (pollId: string, optionIndex: number) => Promise<PollData>;
  updatePoll?: (
    pollId: string,
    patch: { question?: string; options?: string[] },
  ) => Promise<void>;
  countdownLabels?: CountdownLabels;
  requestDate?: (
    current: Date | null,
    anchor?: OverlayAnchorRect,
  ) => Promise<Date | null | undefined>;
  resolveCoordinates?: (address: string) => Promise<Coordinates | null>;
  resolveRecordingUrl?: (recId: string) => string;
  resolveWeather?: (place: { lat: number; lng: number }) => Promise<{
    temperature: number;
    unit?: string;
    summary?: string;
    icon?: string;
  } | null>;
  readonlyDisplay?: "link" | "block";
  guards?: MarBlockGuard[];
  requestGuard?: (current: MarBlockGuard | null) => Promise<MarBlockGuard | null>;
  createGuarded?: (blockId: string, guard: MarBlockGuard, content: MarDocument) => Promise<boolean>;
  resolveGuarded?: (blockId: string) => Promise<MarGuardedBlock | null>;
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
  onOpenRecording?: (recId: string) => void;
  onOpenMention?: (mention: { id: string; type: string; href: string }) => void;
  onOpenPageBlock?: (assetId: string) => void;
  onRenamePageBlock?: (assetId: string, label: string) => void;
  onCreatePageBlock?: (assetId: string) => void;
  onOpenArticle?: (articleId: string) => void;
}
