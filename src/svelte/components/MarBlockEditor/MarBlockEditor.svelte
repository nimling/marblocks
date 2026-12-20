<script lang="ts">
  import "@/styles/reader.css";
  import "@/styles/editor.css";
  import "../../utils/signals";
  import { onDestroy, untrack, type Snippet } from "svelte";
    import { contentString } from "@/serialize/json";
  import type { BlockEngine } from "@/engine/BlockEngine";
  import {
    createMountedEngine,
    updateMountedEngine,
    type MountedCollab,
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
  import { portal } from "../../utils/portal";
  import MarBlockReader from "../MarBlockReader/MarBlockReader.svelte";
  import Frontmatter from "../MarBlockReader/Frontmatter.svelte";
  import { resolveBlockPart } from "../MarBlockReader/views";
  import BlockTree from "./BlockTree.svelte";
  import RemoteCursors from "./RemoteCursors.svelte";

  const Icon = resolveBlockPart("icon")?.component;

  const {
    value = "",
    mode = "edit",
    contentType = "json",
    type,
    engine: hostEngine,
    placeholder,
    slashCommands,
    blockOptions,
    collab,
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
    showFrontmatter,
    createPoll,
    resolvePoll,
    votePoll,
    updatePoll,
    countdownLabels,
    requestDate,
    resolveCoordinates,
    resolveRecordingUrl,
    resolveWeather,
    readonlyDisplay,
    guards,
    requestGuard,
    createGuarded,
    resolveGuarded,
    updateGuarded,
    deleteGuarded,
    shortcuts = true,
    clipboard = true,
    dragGhostTo = "body",
    overlayTo,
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
    /** The slash menu: default command titles, { title, kind, options } entries and commands, or { include, exclude, add }. */
    slashCommands?: SlashMenu;
    /** Removes options from the block menu by title and lets the host add or reorder them. */
    blockOptions?: BlockOptionsSpec;
    /** Attaches a collaboration binding to the engine it is given, such as `createYBinding` from the collab entry. */
    collab?: (engine: BlockEngine) => MountedCollab;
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
    /** Draws the document front matter as a table above the blocks. Hidden by default. */
    showFrontmatter?: boolean;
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
    /** Drawn inside the document column, above the surface. */
    before?: Snippet<[{ engine: BlockEngine }]>;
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
    collab,
    content: value,
    editable: mode === "edit",
    contentType,
    type,
    placeholder,
    slashCommands,
    blockOptions,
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
    resolveWeather,
    readonlyDisplay,
    guards,
    requestGuard,
    createGuarded,
    resolveGuarded,
    updateGuarded,
    deleteGuarded,
    overlayTo,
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
  const shown = $derived(shownFrontmatter(view, showFrontmatter));
  const contentStyle = $derived(
    [...(view.width ? [`--mar-block-width:${view.width}`] : []), ...Object.entries(view.cssVars).map(([name, value]) => `${name}:${value}`)].join(";"),
  );

  export const getEngine = (): BlockEngine => engine;
  export const sectionIndex = (): number => reader?.sectionIndex() ?? 0;
  export const sectionCount = (): number => reader?.sectionCount() ?? 0;
  export const goToSection = (index: number): void => reader?.goToSection(index);
  export const nextSection = (): void => reader?.nextSection();
  export const previousSection = (): void => reader?.previousSection();
  export const getContent = (contentType: string, options?: Record<string, unknown>): string =>
    engine.getContent(contentType, options);
  export const startExternalDrag = surface.startExternalDrag;
</script>

{#snippet readerAside()}{@render aside?.({ engine })}{/snippet}
{#snippet readerBefore()}{@render before?.({ engine })}{/snippet}
{#snippet readerAfter()}{@render after?.({ engine })}{/snippet}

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
    {resolveWeather}
    {readonlyDisplay}
    {resolveGuarded}
    {showFrontmatter}
    headingNumbering={engine.numbering.value}
    {onopenpageblock}
    {onopenmention}
    {onopenrecording}
    {onsectionchange}
    aside={aside ? readerAside : undefined}
    before={before ? readerBefore : undefined}
    after={after ? readerAfter : undefined}
    {steps}
  />
{:else}
  <div bind:this={frameEl} class="mar-block-editor">
    {@render aside?.({ engine })}
    <div class={["mar-block-editor-content", view.cssClass]} style={contentStyle}>
      {@render before?.({ engine })}
      {#if shown.length}<Frontmatter entries={shown} />{/if}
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
