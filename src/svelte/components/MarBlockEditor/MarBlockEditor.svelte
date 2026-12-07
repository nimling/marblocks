<script lang="ts">
  import "@/blockedit.css";
  import "../../utils/signals";
  import { onDestroy, untrack, type Snippet } from "svelte";
  import type * as Y from "yjs";
  import { contentString } from "@/serialize/json";
  import type { BlockEngine } from "@/engine/BlockEngine";
  import { createMountedEngine, updateMountedEngine, type MountedEngineOptions } from "@/engine/editor";
  import type {
    Coordinates,
    EditorConfig,
    EditorOverlay,
    OverlayAnchorRect,
    SlashCommand,
  } from "@/engine/config";
  import type {
    FrontmatterEntry,
    MarContentType,
    MarDocument,
    MarDocumentMode,
    MarDocumentType,
  } from "@/model/types";
  import { documentView } from "@/render/documentView";
  import type { CollabProvider } from "@/collab/provider";
  import { createEditorSurface } from "@/interaction/editorSurface";
  import { setFrontmatter } from "@/ops/blocks";
  import type {
    MarBlockAssetRef,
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
  import { portal } from "../../utils/portal";
  import MarBlockReader from "../MarBlockReader/MarBlockReader.svelte";
  import { resolveBlockPart } from "../MarBlockReader/views";
  import BlockTree from "./BlockTree.svelte";
  import RemoteCursors from "./RemoteCursors.svelte";

  const Icon = resolveBlockPart("icon")?.component;
  const PropertyTable = resolveBlockPart("propertyTable")?.component;

  const {
    value = "",
    mode = "edit",
    contentType = "json",
    type,
    engine: hostEngine,
    placeholder,
    slashCommands,
    ydoc,
    provider,
    collabField,
    user,
    createPageBlock,
    requestMedia,
    uploadFile,
    openAsset,
    searchPages,
    searchArticles,
    resolveArticle,
    resolveLinkPreview,
    searchMentions,
    mentionTypes,
    audioSocketUrl,
    createAudioSocket,
    headingNumbering,
    createPoll,
    resolvePoll,
    votePoll,
    updatePoll,
    countdownLabels,
    requestDate,
    resolveCoordinates,
    resolveRecordingUrl,
    shortcuts = true,
    clipboard = true,
    dragGhostTo = "body",
    onchange,
    onsectionchange,
    onchardiff,
    onopenarticle,
    onopenpageblock,
    oncreatepageblock,
    onrenamepageblock,
    onopenmention,
    onopenrecording,
    onheadingnumberingchange,
    onopenoverlay,
    oncloseoverlay,
    onnotify,
    aside,
    before,
    properties,
    after,
    handle,
    steps,
  }: {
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
    /** Replaces the default slash menu command set. */
    slashCommands?: SlashCommand[];
    /** Yjs document that switches the editor into collaborative mode. */
    ydoc?: Y.Doc;
    /** Awareness and sync provider for the collaboration binding. */
    provider?: CollabProvider | null;
    /** Yjs field the collaboration binding attaches to. */
    collabField?: string;
    /** Local identity shown on remote cursors. */
    user?: { name: string; color: string };
    /** Creates a subpage when the user inserts a page block and returns its reference. */
    createPageBlock?: (name: string) => Promise<MarPageBlockRef | null> | MarPageBlockRef | null;
    /** Asks the host for an asset, picked or uploaded, when a media block needs a source; null when the person cancels. */
    requestMedia?: (kind: MarMediaKind, current?: string) => Promise<MarMediaAsset | null>;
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
    createPoll?: (question: string, options: string[]) => Promise<MarPollRef | null>;
    /** Resolves the live question, options, and vote tallies for a poll block. */
    resolvePoll?: (pollId: string) => Promise<MarPollData>;
    /** Casts a vote on a poll block and returns the refreshed tallies. */
    votePoll?: (pollId: string, optionIndex: number) => Promise<MarPollData>;
    /** Persists question and option edits made while authoring a poll block. */
    updatePoll?: (pollId: string, patch: { question?: string; options?: string[] }) => Promise<void>;
    /** Translated day, hour, minute, and second labels for countdown blocks. */
    countdownLabels?: MarCountdownLabels;
    /** Opens the host date and time picker; undefined on cancel, null to clear. */
    requestDate?: (current: Date | null, anchor?: OverlayAnchorRect) => Promise<Date | null | undefined>;
    /** Resolves an address to latitude and longitude for the map block. */
    resolveCoordinates?: (address: string) => Promise<Coordinates | null>;
    /** Resolves the audio url of a recording. */
    resolveRecordingUrl?: (recId: string) => string;
    /** Whether the surface handles the block shortcuts: selection, undo, redo, move and marks. */
    shortcuts?: boolean;
    /** Whether the surface copies as markdown and converts pasted markdown into blocks. */
    clipboard?: boolean;
    /** Where the drag ghost is mounted, a selector or an element. */
    dragGhostTo?: string | HTMLElement;
    /** Fires with the document serialized per contentType when it changes. */
    onchange?: (value: string) => void;
    /** Fires with the current section index and the section count while reading in steps. */
    onsectionchange?: (state: { index: number; count: number }) => void;
    /** Fires with the change in character count. */
    onchardiff?: (diff: number) => void;
    /** Fires with the article id when an article block is opened. */
    onopenarticle?: (articleId: string) => void;
    /** Fires with the asset id when a page block is opened. */
    onopenpageblock?: (assetId: string) => void;
    /** Fires with the asset id when a page block is created. */
    oncreatepageblock?: (assetId: string) => void;
    /** Fires with the asset id and the label when a page block is renamed. */
    onrenamepageblock?: (payload: { assetId: string; label: string }) => void;
    /** Fires with the mention when a mention of a declared type is opened. */
    onopenmention?: (mention: { id: string; type: string; href: string }) => void;
    /** Fires with the recording id when a recorder block opens its recording. */
    onopenrecording?: (recId: string) => void;
    /** Fires when heading numbering changes inside the editor. */
    onheadingnumberingchange?: (value: MarBlockHeadingNumbering) => void;
    /** Fires when the engine asks the host to open an overlay. */
    onopenoverlay?: (overlay: EditorOverlay) => void;
    /** Fires when the engine asks the host to close an overlay. */
    oncloseoverlay?: (id: string) => void;
    /** Fires when the engine asks the host to show a notice. */
    onnotify?: (severity: "success", summary: string, detail?: string, timeoutMs?: number) => void;
    /** Drawn as a direct child of the editor frame, beside the document column. */
    aside?: Snippet<[{ engine: BlockEngine }]>;
    /** Drawn inside the document column, above the properties and the surface. */
    before?: Snippet<[{ engine: BlockEngine }]>;
    /** Draws the document frontmatter in place of the registered propertyTable part. */
    properties?: Snippet<
      [
        {
          entries: FrontmatterEntry[];
          editable: boolean;
          change: (entries: FrontmatterEntry[]) => void;
          engine: BlockEngine;
        },
      ]
    >;
    /** Drawn inside the document column, below the surface. */
    after?: Snippet<[{ engine: BlockEngine }]>;
    /** Draws the block handle in place of the plain one. */
    handle?: Snippet<
      [
        {
          blockId: string;
          locked: boolean;
          dragStart: (e: PointerEvent) => void;
          openMenu: (e: { currentTarget: EventTarget | null }) => void;
        },
      ]
    >;
    /** Draws the section step control in place of the plain one while reading. */
    steps?: Snippet<
      [
        {
          index: number;
          count: number;
          previous: () => void;
          next: () => void;
          goTo: (index: number) => void;
        },
      ]
    >;
  } = $props();

  const options = (): MountedEngineOptions => ({
    engine: hostEngine,
    ydoc,
    provider,
    collabField,
    user,
    content: value,
    editable: mode === "edit",
    contentType,
    type,
    placeholder,
    slashCommands,
    searchMentions: searchMentions as EditorConfig["searchMentions"],
    mentionTypes,
    searchPages: searchPages as EditorConfig["searchPages"],
    searchArticles,
    resolveArticle,
    createPageBlock: createPageBlock as EditorConfig["createPageBlock"],
    requestMedia: requestMedia as EditorConfig["requestMedia"],
    uploadFile: uploadFile as EditorConfig["uploadFile"],
    openAsset,
    resolveLinkPreview: resolveLinkPreview as EditorConfig["resolveLinkPreview"],
    audioSocketUrl,
    createAudioSocket,
    createPoll: createPoll as EditorConfig["createPoll"],
    resolvePoll: resolvePoll as EditorConfig["resolvePoll"],
    votePoll: votePoll as EditorConfig["votePoll"],
    updatePoll: updatePoll as EditorConfig["updatePoll"],
    countdownLabels,
    requestDate,
    resolveCoordinates,
    resolveRecordingUrl,
    onUpdate: onchange,
    onCharDiff: onchardiff,
    onOpenOverlay: onopenoverlay,
    onCloseOverlay: oncloseoverlay,
    onNotify: onnotify,
    onOpenRecording: onopenrecording,
    onOpenMention: onopenmention,
    onOpenPageBlock: onopenpageblock,
    onRenamePageBlock: (assetId, label) => onrenamepageblock?.({ assetId, label }),
    onCreatePageBlock: oncreatepageblock,
    onOpenArticle: onopenarticle,
  });

  const mounted = createMountedEngine(untrack(options));
  const { engine, binding } = mounted;

  const surface = createEditorSurface(engine, {
    shortcuts: () => shortcuts,
    clipboard: () => clipboard,
  });
  const { hover, drag } = surface;

  onDestroy(() => {
    surface.destroy();
    mounted.destroy();
  });

  $effect(() => {
    const next = options();
    untrack(() => updateMountedEngine(mounted, next));
  });

  $effect(() => {
    const next = value;
    untrack(() => {
      if (mounted.hosted || binding) return;
      if (contentString(next) !== engine.getValue()) engine.setContent(next ?? "");
    });
  });

  $effect(() => {
    const editable = mode !== "read";
    untrack(() => engine.setEditable(editable));
  });

  $effect(() => {
    const next = headingNumbering;
    if (!next) return;
    const { enabled, startLevel } = next;
    untrack(() => {
      if (enabled !== engine.numbering.value.enabled || startLevel !== engine.numbering.value.startLevel) {
        engine.setNumbering(enabled, startLevel);
      }
    });
  });

  onDestroy(
    engine.numbering.subscribe(() => {
      const next = untrack(() => engine.numbering.value);
      onheadingnumberingchange?.({ enabled: next.enabled, startLevel: next.startLevel });
    }),
  );

  let surfaceEl = $state<HTMLElement>();
  let frameEl = $state<HTMLElement>();
  let reader = $state<ReturnType<typeof MarBlockReader>>();

  $effect(() => {
    if (surfaceEl) surface.bind(surfaceEl, frameEl ?? null);
  });

  const view = $derived(documentView(engine.doc.value));
  const setProperties = (next: FrontmatterEntry[]): void =>
    engine.dispatch((doc) => setFrontmatter(doc, next));

  export const getEngine = (): BlockEngine => engine;
  export const sectionIndex = (): number => reader?.sectionIndex() ?? 0;
  export const sectionCount = (): number => reader?.sectionCount() ?? 0;
  export const goToSection = (index: number): void => reader?.goToSection(index);
  export const nextSection = (): void => reader?.nextSection();
  export const previousSection = (): void => reader?.previousSection();
  export const getMarkdown = (): string => engine.getMarkdown();
  export const getHTML = (): string => engine.getHTML();
  export const startExternalDrag = surface.startExternalDrag;
</script>

{#snippet readerAside()}{@render aside?.({ engine })}{/snippet}
{#snippet readerBefore()}{@render before?.({ engine })}{/snippet}
{#snippet readerAfter()}{@render after?.({ engine })}{/snippet}
{#snippet readerProperties(scope: { entries: FrontmatterEntry[] })}{@render properties?.({
    entries: scope.entries,
    editable: false,
    change: setProperties,
    engine,
  })}{/snippet}

{#if !engine.editable.value}
  <MarBlockReader
    bind:this={reader}
    value={engine.doc.value}
    {openAsset}
    {mentionTypes}
    {resolveLinkPreview}
    {resolvePoll}
    {votePoll}
    {countdownLabels}
    {audioSocketUrl}
    {createAudioSocket}
    headingNumbering={engine.numbering.value}
    {onopenpageblock}
    {onopenmention}
    {onopenrecording}
    {onsectionchange}
    aside={aside ? readerAside : undefined}
    before={before ? readerBefore : undefined}
    properties={properties ? readerProperties : undefined}
    after={after ? readerAfter : undefined}
    {steps}
  />
{:else}
  <div bind:this={frameEl} class="mar-block-editor">
    {@render aside?.({ engine })}
    <div class="mar-block-editor-content" style:--mar-block-width={view.width} style:--mar-block-inset={view.padding}>
      {@render before?.({ engine })}
      {#if properties}
        {@render properties({ entries: view.frontmatter, editable: true, change: setProperties, engine })}
      {:else if view.frontmatter.length && PropertyTable}
        <PropertyTable entries={view.frontmatter} editable onchange={setProperties} />
      {/if}
      <div bind:this={surfaceEl} class={["mar-block-surface", view.empty ? "mar-block-surface-empty" : ""]}>
        <BlockTree ids={engine.doc.value.root} {engine} />
        {#if binding}
          <RemoteCursors peers={binding.peers.value} host={surfaceEl} />
        {/if}
      </div>
      {#if view.numbering && view.pageNumber}
        <div
          class="mar-block-page-number"
          data-format={view.numbering.format}
          data-position={view.numbering.position}
          style:--mar-page-from={view.numbering.from}
          style:--mar-page-count={view.pageCount}
        ></div>
      {/if}
      {@render after?.({ engine })}
    </div>

    {#if surface.handleVisible() && hover.hoveredId.value}
      <div
        class="mar-block-handle-group"
        contenteditable="false"
        role="presentation"
        style:top={`${hover.top.value}px`}
        style:left={`${hover.left.value}px`}
        onpointerenter={() => (hover.overHandle.value = true)}
        onpointerleave={() => (hover.overHandle.value = false)}
      >
        {#if handle}
          {@render handle({
            blockId: hover.hoveredId.value,
            locked: surface.hoveredLocked(),
            dragStart: surface.dragStart,
            openMenu: surface.openMenu,
          })}
        {:else}
          <button
            type="button"
            title="Options, drag to move"
            class="mar-block-handle-more"
            onpointerdown={surface.dragStart}
            onclick={surface.openMenu}
          >
            {#if Icon}
              <Icon icon="more-vert" />
            {:else}
              <span aria-hidden="true">⋮</span>
            {/if}
          </button>
        {/if}
      </div>
    {/if}

    {#if drag.dragging.value && drag.ghostHtml.value}
      <div
        use:portal={dragGhostTo}
        class={["mar-block-drag-ghost", drag.ghostChip.value ? "mar-block-drag-ghost-chip" : ""]}
        style:top={`${drag.ghostY.value + 6}px`}
        style:left={`${drag.ghostX.value + 6}px`}
        style:width="max-content"
        style:max-width="36.5714em"
      >
        {@html drag.ghostHtml.value}
      </div>
    {/if}
  </div>
{/if}
