import {
  createElement,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { contentString } from "@/serialize/json";
import type { BlockEngine } from "@/engine/BlockEngine";
import {
  createMountedEngine,
  updateMountedEngine,
  type MountedCollab,
  type MountedEngine,
  type MountedEngineOptions,
} from "@/engine/editor";
import type { EditorConfig, EditorOverlay } from "@/engine/config";
import type {
  MarContentType,
  MarDocument,
  MarDocumentType,
} from "@/model/types";
import { documentView, shownFrontmatter, visibleRoot } from "@/render/documentView";
import { createReaderSurface } from "@/interaction/editorSurface";
import type {
  MarArticleBlockRef,
  MarGuardedBlock,
  MarBlockHeadingNumbering,
  MarBlockLinkPreview,
  MarPollData,
  MarCountdownLabels,
} from "@/types/marBlockEditor.types";
import { BlockTree } from "../../render/BlockTree";
import { resolveBlockPart } from "../../render/registry";
import { useDestroy, useSignals } from "../../render/signals";
import { Frontmatter } from "../../render/Frontmatter";

export interface MarBlockReaderSteps {
  index: number;
  count: number;
  previous: () => void;
  next: () => void;
  goTo: (index: number) => void;
}

export interface MarBlockReaderProps {
  /** Document content as a json MarDocument, or as a string read per contentType. */
  value?: MarDocument | string;
  /** How a string value is read. */
  contentType?: MarContentType;
  /** Document type; a template sets the edit modes and a document enforces them. */
  type?: MarDocumentType;
  /** Renders an engine the host created instead of creating one; every other content, collaboration and callback prop is then left to that engine. */
  engine?: BlockEngine | null;
  /** Attaches a collaboration binding to the engine it is given, such as `createYBinding` from the collab entry. */
  collab?: (engine: BlockEngine) => MountedCollab;
  /** Opens an asset when a block requests it. */
  openAsset?: (assetId: string) => void;
  /** Mention types the host opens; a mention of any other type reads as inert text. Left empty, every type is accepted. */
  mentionTypes?: string[];
  /** Resolves rich metadata for bookmark, embed, and link cards. */
  resolveLinkPreview?: (url: string) => Promise<MarBlockLinkPreview>;
  /** Resolves the current entry of an article block. */
  resolveArticle?: (articleId: string) => Promise<MarArticleBlockRef>;
  /** Resolves the live question, options, and vote tallies for a poll block. */
  resolvePoll?: (pollId: string) => Promise<MarPollData>;
  /** Casts a vote on a poll block and returns the refreshed tallies. */
  votePoll?: (pollId: string, optionIndex: number) => Promise<MarPollData>;
  /** Translated day, hour, minute, and second labels for countdown blocks. */
  countdownLabels?: MarCountdownLabels;
  /** WebSocket endpoint for recorder block playback. */
  audioSocketUrl?: string;
  /** Factory alternative to audioSocketUrl for the recorder socket. */
  createAudioSocket?: () => WebSocket;
  /** Resolves the audio url of a recording. */
  resolveRecordingUrl?: (recId: string) => string;
  /** Resolves the current weather reading for the place of a weather block. */
  resolveWeather?: (place: { lat: number; lng: number }) => Promise<{ temperature: number; unit?: string; summary?: string; icon?: string } | null>;
  /** How audio, video, pdf, file, bookmark, link preview, embed and page blocks are read by default, as a link or as the full block; a block that sets its own read view keeps it. */
  readonlyDisplay?: "link" | "block";
  /** The content and the guard of a guarded block; null leaves the block undrawn. */
  resolveGuarded?: (blockId: string) => Promise<MarGuardedBlock | null>;
  /** Controls automatic heading numbering. */
  headingNumbering?: MarBlockHeadingNumbering;
  /** A page block asks to be opened. */
  onOpenPageBlock?: (assetId: string) => void;
  /** An article block asks to be opened. */
  onOpenArticle?: (articleId: string) => void;
  /** A mention of a declared type is opened. */
  onOpenMention?: (mention: { id: string; type: string; href: string }) => void;
  /** A recording asks to be opened. */
  onOpenRecording?: (recId: string) => void;
  /** The visible section of a stepped document changed. */
  onSectionChange?: (state: { index: number; count: number }) => void;
  /** The engine asks the host to open an overlay. */
  onOpenOverlay?: (overlay: EditorOverlay) => void;
  /** The engine asks the host to close an overlay. */
  onCloseOverlay?: (id: string) => void;
  /** Where the built in overlays are mounted. Each one sits on its anchor inside the editor by default. */
  overlayTo?: string | HTMLElement;
  /** Draws the document front matter as a table above the blocks. Hidden by default. */
  showFrontmatter?: boolean;
  /** The engine asks the host to show a notice. */
  onNotify?: (severity: "success", summary: string, detail?: string, timeoutMs?: number) => void;
  /** Drawn beside the document column. */
  aside?: (props: { engine: BlockEngine }) => ReactNode;
  /** Drawn above the document. */
  before?: (props: { engine: BlockEngine }) => ReactNode;
  /** Drawn below the document. */
  after?: (props: { engine: BlockEngine }) => ReactNode;
  /** Replaces the step control of a stepped document. */
  steps?: (props: MarBlockReaderSteps) => ReactNode;
}

export interface MarBlockReaderHandle {
  engine: BlockEngine;
  sectionIndex: number;
  sectionCount: number;
  goToSection: (index: number) => void;
  nextSection: () => void;
  previousSection: () => void;
}

const readerOptions = (props: MarBlockReaderProps): MountedEngineOptions => ({
  engine: props.engine,
  collab: props.collab,
  content: props.value ?? "",
  editable: false,
  contentType: props.contentType ?? "json",
  type: props.type,
  openAsset: props.openAsset,
  mentionTypes: props.mentionTypes,
  resolveLinkPreview: props.resolveLinkPreview as EditorConfig["resolveLinkPreview"],
  resolveArticle: props.resolveArticle,
  resolvePoll: props.resolvePoll as EditorConfig["resolvePoll"],
  votePoll: props.votePoll as EditorConfig["votePoll"],
  countdownLabels: props.countdownLabels,
  audioSocketUrl: props.audioSocketUrl,
  createAudioSocket: props.createAudioSocket,
  resolveRecordingUrl: props.resolveRecordingUrl,
  resolveWeather: props.resolveWeather,
  readonlyDisplay: props.readonlyDisplay,
  resolveGuarded: props.resolveGuarded,
  overlayTo: props.overlayTo,
  onOpenOverlay: props.onOpenOverlay,
  onCloseOverlay: props.onCloseOverlay,
  onNotify: props.onNotify,
  onOpenRecording: props.onOpenRecording,
  onOpenMention: props.onOpenMention,
  onOpenPageBlock: props.onOpenPageBlock,
  onOpenArticle: props.onOpenArticle,
});

export const MarBlockReader = forwardRef<MarBlockReaderHandle, MarBlockReaderProps>((props, ref) => {
  const [mounted] = useState<MountedEngine>(() => createMountedEngine(readerOptions(props)));
  const { engine, binding } = mounted;
  const [surface] = useState(() => createReaderSurface(engine));
  const surfaceEl = useRef<HTMLDivElement | null>(null);
  const [sectionIndex, setSectionIndex] = useState(0);

  useSignals(engine.doc, engine.selection, engine.editable, engine.numbering, engine.redraw);

  useEffect(() => {
    updateMountedEngine(mounted, readerOptions(props));
  });

  useDestroy(() => {
    surface.destroy();
    mounted.destroy();
  });

  useEffect(() => {
    if (mounted.hosted || binding) return;
    if (contentString(props.value) !== engine.getValue()) engine.setContent(props.value ?? "");
  }, [props.value]);

  const numbering = props.headingNumbering;
  useEffect(() => {
    if (mounted.hosted || !numbering) return;
    if (
      numbering.enabled !== engine.numbering.value.enabled ||
      numbering.startLevel !== engine.numbering.value.startLevel
    ) {
      engine.setNumbering(numbering.enabled, numbering.startLevel);
    }
  }, [numbering?.enabled, numbering?.startLevel]);

  useLayoutEffect(() => {
    surface.bind(surfaceEl.current);
  });

  const view = documentView(engine.doc.value);
  const shown = shownFrontmatter(view, props.showFrontmatter);
  const sectionCount = view.stepped ? view.sections.length : 0;
  const index = sectionCount && sectionIndex > sectionCount - 1 ? sectionCount - 1 : sectionIndex;

  const goToSection = (next: number): void => {
    const last = view.sections.length - 1;
    if (last < 0) return;
    setSectionIndex(Math.min(Math.max(next, 0), last));
  };
  const nextSection = (): void => goToSection(index + 1);
  const previousSection = (): void => goToSection(index - 1);

  useEffect(() => {
    if (view.stepped) props.onSectionChange?.({ index, count: sectionCount });
  }, [index, sectionCount, view.stepped]);

  useImperativeHandle(ref, () => ({
    engine,
    sectionIndex: index,
    sectionCount,
    goToSection,
    nextSection,
    previousSection,
  }));

  const icon = resolveBlockPart("icon")?.component;

  return createElement(
    "div",
    { className: "mar-block-editor mar-block-editor-readonly mar-block-reader" },
    props.aside?.({ engine }),
    createElement(
      "div",
      {
        className: view.cssClass ? `mar-block-editor-content ${view.cssClass}` : "mar-block-editor-content",
        style: { "--mar-block-width": view.width, ...view.cssVars } as CSSProperties,
      },
      props.before?.({ engine }),
      shown.length
        ? createElement(Frontmatter, { entries: shown })
        : null,
      createElement(
        "div",
        { ref: surfaceEl, className: "mar-block-surface" },
        createElement(BlockTree, { ids: visibleRoot(engine.doc.value, view, index), engine }),
      ),
      view.numbering && view.pageNumber
        ? createElement("div", {
            className: "mar-block-page-number",
            "data-format": view.numbering.format,
            "data-position": view.numbering.position,
            style: {
              "--mar-page-from": view.numbering.from,
              "--mar-page-count": view.pageCount,
            } as CSSProperties,
          })
        : null,
      view.stepped
        ? props.steps
          ? props.steps({ index, count: sectionCount, previous: previousSection, next: nextSection, goTo: goToSection })
          : createElement(
              "div",
              { className: "mar-block-reader-steps" },
              createElement(
                "button",
                {
                  type: "button",
                  className: "mar-block-reader-step-btn",
                  title: "Previous section",
                  disabled: index === 0,
                  onClick: previousSection,
                },
                icon
                  ? createElement(icon, { icon: "chevron-left" })
                  : createElement("span", { "aria-hidden": "true" }, "‹"),
              ),
              createElement("span", { className: "mar-block-reader-step" }, `${index + 1} / ${sectionCount}`),
              createElement(
                "button",
                {
                  type: "button",
                  className: "mar-block-reader-step-btn",
                  title: "Next section",
                  disabled: index >= sectionCount - 1,
                  onClick: nextSection,
                },
                icon
                  ? createElement(icon, { icon: "chevron-right" })
                  : createElement("span", { "aria-hidden": "true" }, "›"),
              ),
            )
        : null,
      props.after?.({ engine }),
    ),
  );
});

MarBlockReader.displayName = "MarBlockReader";
