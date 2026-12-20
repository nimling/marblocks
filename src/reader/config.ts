import type { MarContentType, MarDocumentType } from "../model/types";
import type { MarArticleBlockRef, MarGuardedBlock } from "../types/marBlockEditor.types";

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
  /** Opens the options of the mention. The reader sets none, so its card has no options button. */
  onMore?: (anchor: HTMLElement) => void;
  onDragStart?: (ev: PointerEvent) => void;
}

export interface MentionCardOverlay extends OverlayBase {
  type: "mentionCard";
  props: MentionCardProps;
}

/** The overlays a reader opens. */
export type ReaderOverlay = TooltipOverlay | MentionCardOverlay;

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

/** What the reader draws from the host: the callbacks and resolvers a block reads. */
export interface ReaderConfig {
  contentType?: MarContentType;
  type?: MarDocumentType;
  mentionTypes?: string[];
  resolveArticle?: (articleId: string) => Promise<MarArticleBlockRef>;
  openAsset?: (assetId: string) => void;
  resolveLinkPreview?: (url: string) => Promise<Record<string, unknown>>;
  audioSocketUrl?: string;
  createAudioSocket?: () => WebSocket;
  resolvePoll?: (pollId: string) => Promise<PollData>;
  votePoll?: (pollId: string, optionIndex: number) => Promise<PollData>;
  countdownLabels?: CountdownLabels;
  resolveRecordingUrl?: (recId: string) => string;
  resolveWeather?: (place: { lat: number; lng: number }) => Promise<{
    temperature: number;
    unit?: string;
    summary?: string;
    icon?: string;
  } | null>;
  readonlyDisplay?: "link" | "block";
  resolveGuarded?: (blockId: string) => Promise<MarGuardedBlock | null>;
  onOpenOverlay?: (overlay: ReaderOverlay) => void;
  onCloseOverlay?: (id: string) => void;
  onOpenRecording?: (recId: string) => void;
  onOpenMention?: (mention: { id: string; type: string; href: string }) => void;
  onOpenPageBlock?: (assetId: string) => void;
  onOpenArticle?: (articleId: string) => void;
}
