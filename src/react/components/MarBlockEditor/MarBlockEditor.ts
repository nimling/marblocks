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
import { createPortal } from "react-dom";
import { contentString } from "@/serialize/json";
import type { BlockEngine } from "@/engine/BlockEngine";
import {
  createMountedEngine,
  updateMountedEngine,
  type MountedCollab,
  type MountedEngine,
  type MountedEngineOptions,
} from "@/engine/editor";
import type {
  Coordinates,
  EditorConfig,
  EditorOverlay,
  OverlayAnchorRect,
  SlashMenu,
  BlockOptionsSpec,
} from "@/engine/config";
import type {
  MarContentType,
  MarDocument,
  MarDocumentMode,
  MarDocumentType,
} from "@/model/types";
import { documentView, shownFrontmatter } from "@/render/documentView";
import { createEditorSurface } from "@/interaction/editorSurface";
import type {
  MarBlockAssetRef,
  MarBlockGuard,
  MarGuardedBlock,
  MarBlockLinkPreview,
  MarBlockMention,
  MarBlockHeadingNumbering,
  MarArticleBlockRef,
  MarPageBlockRef,
  MarPollData,
  MarPollRef,
  MarCountdownLabels,
} from "@/types/marBlockEditor.types";
import type { MarMediaAsset, MarMediaKind } from "@/types/media.types";
import { BlockTree } from "../../render/BlockTree";
import { RemoteCursors } from "../../render/RemoteCursors";
import { resolveBlockPart } from "../../render/registry";
import { useDestroy, useSignals } from "../../render/signals";
import { Frontmatter } from "../../render/Frontmatter";
import {
  MarBlockReader,
  type MarBlockReaderHandle,
  type MarBlockReaderSteps,
} from "../MarBlockReader";

export interface MarBlockEditorHandleProps {
  blockId: string;
  locked: boolean;
  dragStart: (e: PointerEvent) => void;
  openMenu: (e: { currentTarget: EventTarget | null }) => void;
}

export interface MarBlockEditorProps {
  /** Document content as a json MarDocument, or as a string read per contentType. */
  value?: MarDocument | string;
  /** Whether the document is authored or read, switched live. */
  mode?: MarDocumentMode;
  /** How a string value is read and emitted. */
  contentType?: MarContentType;
  /** Document type; a template sets the edit modes and a document enforces them. */
  type?: MarDocumentType;
  /** Mounts an engine the host created instead of creating one; every other content, collaboration and callback prop is then left to that engine. */
  engine?: BlockEngine | null;
  /** Hint text shown on an empty paragraph. */
  placeholder?: string;
  /** The slash menu: default command titles, { title, kind, options } entries and commands, or { include, exclude, add }. */
  slashCommands?: SlashMenu;
  /** Removes options from the block menu by title and lets the host add or reorder them. */
  blockOptions?: BlockOptionsSpec;
  /** Attaches a collaboration binding to the engine it is given, such as `createYBinding` from the collab entry. */
  collab?: (engine: BlockEngine) => MountedCollab;
  /** Creates a subpage when the user inserts a page block and returns its reference. */
  createPageBlock?: (name: string) =>
    | Promise<MarPageBlockRef | null>
    | MarPageBlockRef
    | null;
  /** Asks the host for an asset, picked or uploaded, when a media block needs a source; null when the person cancels. */
  requestMedia?: (
    kind: MarMediaKind,
    current?: string,
  ) => Promise<MarMediaAsset | null>;
  /** Handles file drops and uploads and returns the stored asset reference. */
  uploadFile?: (file: File, documentId?: string) => Promise<MarBlockAssetRef>;
  /** Opens an asset when a block requests it. */
  openAsset?: (assetId: string) => void;
  /** Supplies page suggestions for page blocks. */
  searchPages?: (query: string) => Promise<MarPageBlockRef[]>;
  /** Supplies article suggestions for article blocks. */
  searchArticles?: (query: string) => Promise<MarArticleBlockRef[]>;
  /** Resolves the current entry of an article block so it is drawn fresh without rewriting the document. */
  resolveArticle?: (articleId: string) => Promise<MarArticleBlockRef>;
  /** Resolves rich metadata for bookmark and embed blocks. */
  resolveLinkPreview?: (url: string) => Promise<MarBlockLinkPreview>;
  /** Supplies mention suggestions for the mention popup. */
  searchMentions?: (query: string) => Promise<MarBlockMention[]>;
  /** Mention types the host opens; a suggestion or a mention of any other type is dropped. Left empty, every type is accepted. */
  mentionTypes?: string[];
  /** WebSocket endpoint for the recorder block. */
  audioSocketUrl?: string;
  /** Factory alternative to audioSocketUrl for the recorder socket. */
  createAudioSocket?: () => WebSocket;
  /** Controls automatic heading numbering, echoed back on change. */
  headingNumbering?: MarBlockHeadingNumbering;
  /** Creates the backing poll when the user inserts a poll block and returns its reference. */
  createPoll?: (
    question: string,
    options: string[],
  ) => Promise<MarPollRef | null>;
  /** Resolves the live question, options, and vote tallies for a poll block. */
  resolvePoll?: (pollId: string) => Promise<MarPollData>;
  /** Casts a vote on a poll block and returns the refreshed tallies. */
  votePoll?: (pollId: string, optionIndex: number) => Promise<MarPollData>;
  /** Persists question and option edits made while authoring a poll block. */
  updatePoll?: (
    pollId: string,
    patch: { question?: string; options?: string[] },
  ) => Promise<void>;
  /** Translated day, hour, minute, and second labels for countdown blocks. */
  countdownLabels?: MarCountdownLabels;
  /** Opens the host date and time picker; undefined on cancel, null to clear. */
  requestDate?: (
    current: Date | null,
    anchor?: OverlayAnchorRect,
  ) => Promise<Date | null | undefined>;
  /** Resolves an address to latitude and longitude for the map block. */
  resolveCoordinates?: (address: string) => Promise<Coordinates | null>;
  /** Resolves the audio url of a recording. */
  resolveRecordingUrl?: (recId: string) => string;
  /** Resolves the current weather reading for the place of a weather block. */
  resolveWeather?: (place: { lat: number; lng: number }) => Promise<{ temperature: number; unit?: string; summary?: string; icon?: string } | null>;
  /** How audio, video, pdf, file, bookmark, link preview, embed and page blocks are read by default, as a link or as the full block; a block that sets its own read view keeps it. */
  readonlyDisplay?: "link" | "block";
  /** The guards a block may be hidden behind, offered by Hide behind in the block menu. */
  guards?: MarBlockGuard[];
  /** Asks the host for a new guard, handed the current one; null when the person cancels. */
  requestGuard?: (current: MarBlockGuard | null) => Promise<MarBlockGuard | null>;
  /** Keeps blocks hidden behind a guard under the id of the guarded block that takes their place; false keeps them in the document. */
  createGuarded?: (blockId: string, guard: MarBlockGuard, content: MarDocument) => Promise<boolean>;
  /** The content and the guard of a guarded block; null leaves the block undrawn. */
  resolveGuarded?: (blockId: string) => Promise<MarGuardedBlock | null>;
  /** Moves a guarded block behind another guard. */
  updateGuarded?: (blockId: string, patch: { guard: MarBlockGuard; content: MarDocument }) => Promise<void>;
  /** Lets a guarded block go and hands back its content, which returns to the document; null keeps it hidden. */
  deleteGuarded?: (blockId: string) => Promise<MarDocument | string | null>;
  /** Whether the surface handles the block shortcuts: selection, undo, redo, move and marks. */
  shortcuts?: boolean;
  /** Whether the surface copies as markdown and converts pasted markdown into blocks. */
  clipboard?: boolean;
  /** Where the drag ghost is mounted, a selector or an element. */
  dragGhostTo?: string | HTMLElement;
  /** Where the built in overlays are mounted. Each one sits on its anchor inside the editor by default. */
  overlayTo?: string | HTMLElement;
  /** Draws the document front matter as a table above the blocks, in the editor and in read mode. Hidden by default. */
  showFrontmatter?: boolean;
  /** The document changed; the value is serialized per contentType. */
  onChange?: (value: string) => void;
  /** The visible section of a stepped document changed. */
  onSectionChange?: (state: { index: number; count: number }) => void;
  /** The character count changed by this many characters. */
  onCharDiff?: (diff: number) => void;
  /** An article block asks to be opened. */
  onOpenArticle?: (articleId: string) => void;
  /** A page block asks to be opened. */
  onOpenPageBlock?: (assetId: string) => void;
  /** A page block was created. */
  onCreatePageBlock?: (assetId: string) => void;
  /** A page block was renamed. */
  onRenamePageBlock?: (payload: { assetId: string; label: string }) => void;
  /** A mention of a declared type is opened. */
  onOpenMention?: (mention: { id: string; type: string; href: string }) => void;
  /** A recording asks to be opened. */
  onOpenRecording?: (recId: string) => void;
  /** Heading numbering changed inside the editor. */
  onHeadingNumberingChange?: (value: MarBlockHeadingNumbering) => void;
  /** The engine asks the host to open an overlay. */
  onOpenOverlay?: (overlay: EditorOverlay) => void;
  /** The engine asks the host to close an overlay. */
  onCloseOverlay?: (id: string) => void;
  /** The engine asks the host to show a notice. */
  onNotify?: (severity: "success", summary: string, detail?: string, timeoutMs?: number) => void;
  /** Drawn beside the document column. */
  aside?: (props: { engine: BlockEngine }) => ReactNode;
  /** Drawn above the document. */
  before?: (props: { engine: BlockEngine }) => ReactNode;
  /** Drawn below the document. */
  after?: (props: { engine: BlockEngine }) => ReactNode;
  /** Replaces the block handle. */
  handle?: (props: MarBlockEditorHandleProps) => ReactNode;
  /** Replaces the step control of a stepped document in read mode. */
  steps?: (props: MarBlockReaderSteps) => ReactNode;
}

export interface MarBlockEditorHandle {
  engine: BlockEngine;
  editor: BlockEngine;
  sectionIndex: number;
  sectionCount: number;
  goToSection: (index: number) => void;
  nextSection: () => void;
  previousSection: () => void;
  getContent: (contentType: string, options?: Record<string, unknown>) => string;
  startExternalDrag: (
    e: PointerEvent,
    opts: { label: string; icon?: string; insert: (ctx: { engine: BlockEngine }) => void },
  ) => void;
}

const editorOptions = (props: MarBlockEditorProps): MountedEngineOptions => ({
  engine: props.engine,
  collab: props.collab,
  content: props.value ?? "",
  editable: (props.mode ?? "edit") === "edit",
  contentType: props.contentType ?? "json",
  type: props.type,
  placeholder: props.placeholder,
  slashCommands: props.slashCommands,
  blockOptions: props.blockOptions,
  searchMentions: props.searchMentions as EditorConfig["searchMentions"],
  mentionTypes: props.mentionTypes,
  searchPages: props.searchPages as EditorConfig["searchPages"],
  searchArticles: props.searchArticles,
  resolveArticle: props.resolveArticle,
  createPageBlock: props.createPageBlock as EditorConfig["createPageBlock"],
  requestMedia: props.requestMedia as EditorConfig["requestMedia"],
  uploadFile: props.uploadFile as EditorConfig["uploadFile"],
  openAsset: props.openAsset,
  resolveLinkPreview: props.resolveLinkPreview as EditorConfig["resolveLinkPreview"],
  audioSocketUrl: props.audioSocketUrl,
  createAudioSocket: props.createAudioSocket,
  createPoll: props.createPoll as EditorConfig["createPoll"],
  resolvePoll: props.resolvePoll as EditorConfig["resolvePoll"],
  votePoll: props.votePoll as EditorConfig["votePoll"],
  updatePoll: props.updatePoll as EditorConfig["updatePoll"],
  countdownLabels: props.countdownLabels,
  requestDate: props.requestDate,
  resolveCoordinates: props.resolveCoordinates,
  resolveRecordingUrl: props.resolveRecordingUrl,
  resolveWeather: props.resolveWeather,
  readonlyDisplay: props.readonlyDisplay,
  guards: props.guards,
  requestGuard: props.requestGuard,
  createGuarded: props.createGuarded,
  resolveGuarded: props.resolveGuarded,
  updateGuarded: props.updateGuarded,
  deleteGuarded: props.deleteGuarded,
  overlayTo: props.overlayTo,
  onUpdate: props.onChange,
  onCharDiff: props.onCharDiff,
  onOpenOverlay: props.onOpenOverlay,
  onCloseOverlay: props.onCloseOverlay,
  onNotify: props.onNotify,
  onOpenRecording: props.onOpenRecording,
  onOpenMention: props.onOpenMention,
  onOpenPageBlock: props.onOpenPageBlock,
  onRenamePageBlock: (assetId, label) => props.onRenamePageBlock?.({ assetId, label }),
  onCreatePageBlock: props.onCreatePageBlock,
  onOpenArticle: props.onOpenArticle,
});

export const MarBlockEditor = forwardRef<MarBlockEditorHandle, MarBlockEditorProps>((props, ref) => {
  const latest = useRef(props);
  latest.current = props;
  const [mounted] = useState<MountedEngine>(() => createMountedEngine(editorOptions(props)));
  const { engine, binding } = mounted;
  const [surface] = useState(() =>
    createEditorSurface(engine, {
      shortcuts: () => latest.current.shortcuts ?? true,
      clipboard: () => latest.current.clipboard ?? true,
    }),
  );
  const { hover, drag } = surface;
  const surfaceEl = useRef<HTMLDivElement | null>(null);
  const frameEl = useRef<HTMLDivElement | null>(null);
  const reader = useRef<MarBlockReaderHandle | null>(null);

  useSignals(
    engine.doc,
    engine.selection,
    engine.editable,
    engine.numbering,
    engine.redraw,
    hover.hoveredId,
    hover.top,
    hover.left,
    drag.dragging,
    drag.ghostHtml,
    drag.ghostChip,
    drag.ghostX,
    drag.ghostY,
    binding?.peers,
  );

  useEffect(() => {
    updateMountedEngine(mounted, editorOptions(props));
  });

  useDestroy(() => {
    surface.destroy();
    mounted.destroy();
  });

  useEffect(() => {
    if (mounted.hosted || binding) return;
    if (contentString(props.value) !== engine.getValue()) engine.setContent(props.value ?? "");
  }, [props.value]);

  useEffect(() => {
    engine.setEditable((props.mode ?? "edit") !== "read");
  }, [props.mode]);

  const numbering = props.headingNumbering;
  useEffect(() => {
    if (!numbering) return;
    if (
      numbering.enabled !== engine.numbering.value.enabled ||
      numbering.startLevel !== engine.numbering.value.startLevel
    ) {
      engine.setNumbering(numbering.enabled, numbering.startLevel);
    }
  }, [numbering?.enabled, numbering?.startLevel]);

  useEffect(
    () =>
      engine.numbering.subscribe(() => {
        const value = engine.numbering.value;
        latest.current.onHeadingNumberingChange?.({
          enabled: value.enabled,
          startLevel: value.startLevel,
        });
      }),
    [engine],
  );

  useLayoutEffect(() => {
    if (surfaceEl.current) surface.bind(surfaceEl.current, frameEl.current);
  });

  useImperativeHandle(ref, () => ({
    engine,
    editor: engine,
    get sectionIndex() {
      return reader.current?.sectionIndex ?? 0;
    },
    get sectionCount() {
      return reader.current?.sectionCount ?? 0;
    },
    goToSection: (index: number): void => reader.current?.goToSection(index),
    nextSection: (): void => reader.current?.nextSection(),
    previousSection: (): void => reader.current?.previousSection(),
    getContent: (contentType: string, options?: Record<string, unknown>): string => engine.getContent(contentType, options),
    startExternalDrag: surface.startExternalDrag,
  }));

  if (!engine.editable.value) {
    return createElement(MarBlockReader, {
      ref: reader,
      engine,
      showFrontmatter: props.showFrontmatter,
      onSectionChange: props.onSectionChange,
      aside: props.aside && (() => props.aside?.({ engine })),
      before: props.before && (() => props.before?.({ engine })),
      after: props.after && (() => props.after?.({ engine })),
      steps: props.steps,
    });
  }

  const view = documentView(engine.doc.value);
  const shown = shownFrontmatter(view, props.showFrontmatter);
  const icon = resolveBlockPart("icon")?.component;
  const hoveredId = hover.hoveredId.value;
  const ghostTarget =
    typeof document === "undefined"
      ? null
      : typeof (props.dragGhostTo ?? "body") === "string"
        ? document.querySelector((props.dragGhostTo as string | undefined) ?? "body")
        : (props.dragGhostTo as HTMLElement);

  return createElement(
    "div",
    { ref: frameEl, className: "mar-block-editor" },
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
        {
          ref: surfaceEl,
          className: view.empty ? "mar-block-surface mar-block-surface-empty" : "mar-block-surface",
        },
        createElement(BlockTree, { ids: engine.doc.value.root, engine }),
        binding ? createElement(RemoteCursors, { peers: binding.peers.value, host: surfaceEl.current }) : null,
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
      props.after?.({ engine }),
    ),
    surface.handleVisible() && hoveredId
      ? createElement(
          "div",
          {
            className: "mar-block-handle-group",
            contentEditable: false,
            suppressContentEditableWarning: true,
            style: { top: `${hover.top.value}px`, left: `${hover.left.value}px` },
            onPointerEnter: () => {
              hover.overHandle.value = true;
            },
            onPointerLeave: () => {
              hover.overHandle.value = false;
            },
          },
          props.handle
            ? props.handle({
                blockId: hoveredId,
                locked: surface.hoveredLocked(),
                dragStart: surface.dragStart,
                openMenu: surface.openMenu,
              })
            : createElement(
                "button",
                {
                  type: "button",
                  title: "Options, drag to move",
                  className: "mar-block-handle-more",
                  onPointerDown: (e: { nativeEvent: PointerEvent }) => surface.dragStart(e.nativeEvent),
                  onClick: surface.openMenu,
                },
                icon
                  ? createElement(icon, { icon: "more-vert" })
                  : createElement("span", { "aria-hidden": "true" }, "⋮"),
              ),
        )
      : null,
    ghostTarget && drag.dragging.value && drag.ghostHtml.value
      ? createPortal(
          createElement("div", {
            className: drag.ghostChip.value
              ? "mar-block-drag-ghost mar-block-drag-ghost-chip"
              : "mar-block-drag-ghost",
            style: {
              top: `${drag.ghostY.value + 6}px`,
              left: `${drag.ghostX.value + 6}px`,
              width: "max-content",
              maxWidth: "36.5714em",
            },
            dangerouslySetInnerHTML: { __html: drag.ghostHtml.value },
          }),
          ghostTarget,
        )
      : null,
  );
});

MarBlockEditor.displayName = "MarBlockEditor";
