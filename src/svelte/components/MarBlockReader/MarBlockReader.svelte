<script lang="ts">
  import "@/styles/reader.css";
  import "../../utils/signals";
  import { onDestroy, untrack, type Snippet } from "svelte";
  import { createReaderEngine } from "@/reader/engine";
  import type { ReaderConfig } from "@/reader/config";
  import { stopHostData } from "@/engine/hostData";
  import type { MarContentType, MarDocument, MarDocumentType } from "@/model/types";
  import { normalize } from "@/model/normalize";
  import { schema } from "@/model/schema";
  import { updateBlock } from "@/model/tree";
  import { marDocumentFromContent } from "@/serialize/json";
  import { mentionDeclared } from "@/render/inline";
  import type {
    MarGuardedBlock,
    MarBlockHeadingNumbering,
    MarBlockLinkPreview,
    MarCountdownLabels,
    MarPollData,
  } from "@/types/marBlockEditor.types";
  import BlockIcon from "./BlockIcon.svelte";
  import Frontmatter from "./Frontmatter.svelte";
  import BlockTree from "./BlockTree.svelte";
  import { setReaderContext, type MarBlockReaderMention } from "./reader";
  import { resolveBlockPart } from "./views";
  import { documentView, shownFrontmatter } from "@/render/documentView";


  const {
    value = "",
    contentType = "json",
    type,
    openAsset,
    mentionTypes,
    resolveLinkPreview,
    resolvePoll,
    votePoll,
    countdownLabels,
    audioSocketUrl,
    createAudioSocket,
    resolveWeather,
    readonlyDisplay,
    resolveGuarded,
    headingNumbering,
    showFrontmatter,
    onopenpageblock,
    onopenmention,
    onopenrecording,
    onsectionchange,
    aside,
    before,
    after,
    steps,
  }: {
    /**
     * Document content as a json MarDocument, or as a string read per contentType.
     * @mock mockParagraph
     */
    value?: MarDocument | string;
    /** How a string value is read. */
    contentType?: MarContentType;
    /** Document type; a template sets the edit modes and a document enforces them. */
    type?: MarDocumentType;
    /** Opens an asset when a block requests it. */
    openAsset?: (assetId: string) => void;
    /**
     * Reference kinds the host resolves, such as employee, project, asset and article.
     * A mention carrying any other type reads as inert text and never opens.
     * Left empty, every type is accepted.
     */
    mentionTypes?: string[];
    /** Resolves rich metadata for bookmark, embed, and link cards. */
    resolveLinkPreview?: (url: string) => Promise<MarBlockLinkPreview>;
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
    /** Resolves the current weather reading for the place of a weather block. */
    resolveWeather?: (place: { lat: number; lng: number }) => Promise<{ temperature: number; unit?: string; summary?: string; icon?: string } | null>;
    /** How audio, video, pdf, file, bookmark, link preview, embed and page blocks are read by default, as a link or as the full block; a block that sets its own read view keeps it. */
    readonlyDisplay?: "link" | "block";
    /** The content and the guard of a guarded block; null leaves the block undrawn. */
    resolveGuarded?: (blockId: string) => Promise<MarGuardedBlock | null>;
    /** Controls automatic heading numbering. */
    headingNumbering?: MarBlockHeadingNumbering;
    /** Draws the document front matter as a table above the blocks. Hidden by default. */
    showFrontmatter?: boolean;
    /** Fires with the asset id when a page block is opened. */
    onopenpageblock?: (assetId: string) => void;
    /** Fires with the mention when a mention of a declared type is opened. */
    onopenmention?: (mention: MarBlockReaderMention) => void;
    /** Fires with the recording id when a recorder block opens its recording. */
    onopenrecording?: (recId: string) => void;
    /** Fires with the current section index and the section count while reading in steps. */
    onsectionchange?: (state: { index: number; count: number }) => void;
    /** Drawn as a direct child of the reader frame, beside the document column. */
    aside?: Snippet<[{ doc: MarDocument }]>;
    /** Drawn inside the document column, above the surface. */
    before?: Snippet<[{ doc: MarDocument }]>;
    /** Drawn inside the document column, below the surface. */
    after?: Snippet<[{ doc: MarDocument }]>;
    /** Draws the section step control in place of the plain one. */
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

  const read = (): MarDocument => {
    const doc = marDocumentFromContent(value ?? "", contentType);
    return normalize(type ? { ...doc, type } : doc);
  };

  let doc = $state.raw<MarDocument>(read());

  $effect.pre(() => {
    doc = read();
  });

  const numbering = $derived({
    enabled: headingNumbering?.enabled ?? false,
    startLevel: headingNumbering?.startLevel ?? 2,
    startId: null,
  });

  const config = (): ReaderConfig => ({
    openAsset,
    resolveLinkPreview: resolveLinkPreview as ReaderConfig["resolveLinkPreview"],
    resolveWeather,
    readonlyDisplay,
    resolveGuarded,
    onOpenPageBlock: onopenpageblock,
  });

  const engine = createReaderEngine("", untrack(config));

  $effect.pre(() => {
    Object.assign(engine.config, config());
  });

  onDestroy(() => stopHostData(engine));

  setReaderContext({
    engine,
    get doc() {
      return doc;
    },
    get numbering() {
      return numbering;
    },
    get mentionTypes() {
      return mentionTypes;
    },
    get openAsset() {
      return openAsset;
    },
    get resolveLinkPreview() {
      return resolveLinkPreview;
    },
    get resolvePoll() {
      return resolvePoll;
    },
    get votePoll() {
      return votePoll;
    },
    get countdownLabels() {
      return countdownLabels;
    },
    get audioSocketUrl() {
      return audioSocketUrl;
    },
    get createAudioSocket() {
      return createAudioSocket;
    },
    get resolveWeather() {
      return resolveWeather;
    },
    get readonlyDisplay() {
      return readonlyDisplay;
    },
    openMention: (mention) => {
      if (!mentionDeclared(mention.type, mentionTypes)) return;
      onopenmention?.(mention);
    },
    openPageBlock: (assetId) => onopenpageblock?.(assetId),
    openRecording: (recId) => onopenrecording?.(recId),
    update: (id, patch) => {
      doc = updateBlock(doc, id, (b) => ({ ...b, options: { ...b.options, ...patch } }));
    },
  });

  const view = $derived(documentView(doc));
  const shown = $derived(shownFrontmatter(view, showFrontmatter));
  const contentStyle = $derived(
    [...(view.width ? [`--mar-block-width:${view.width}`] : []), ...Object.entries(view.cssVars).map(([name, value]) => `${name}:${value}`)].join(";"),
  );
  const pageNumbering = $derived(doc.page?.numbering ?? null);
  const pageCount = $derived(doc.root.filter((id) => schema[doc.blocks[id]?.kind ?? ""]?.role === "pageBreak").length + 1);

  const sections = $derived(doc.root.filter((id) => schema[doc.blocks[id]?.kind ?? ""]?.role === "section"));
  const stepped = $derived(sections.some((id) => doc.blocks[id]?.read === "section"));

  let current = $state(0);

  export const sectionCount = (): number => (stepped ? sections.length : 0);
  export const sectionIndex = (): number => current;

  export const goToSection = (index: number): void => {
    const last = sections.length - 1;
    if (last < 0) return;
    current = Math.min(Math.max(index, 0), last);
  };
  export const nextSection = (): void => goToSection(current + 1);
  export const previousSection = (): void => goToSection(current - 1);

  const visibleIds = $derived.by(() => {
    if (!stepped) return doc.root;
    const id = sections[current];
    return id ? [id] : [];
  });

  $effect(() => {
    const count = sectionCount();
    if (count && current > count - 1) {
      current = count - 1;
      return;
    }
    if (stepped) onsectionchange?.({ index: current, count });
  });

  const dataOf = (el: HTMLElement): MarBlockReaderMention => ({
    id: el.getAttribute("data-id") ?? "",
    type: el.getAttribute("data-mtype") ?? "",
    href: el.getAttribute("data-href") ?? "",
  });

  const onSurfaceClick = (e: MouseEvent): void => {
    const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-type="mention"]');
    if (!el) return;
    const mention = dataOf(el);
    if (!mention.href || !mentionDeclared(mention.type, mentionTypes)) return;
    if (mention.id) onopenmention?.(mention);
    else window.open(mention.href, "_blank", "noopener");
  };
</script>

<div class="mar-block-editor mar-block-editor-readonly mar-block-reader">
  {@render aside?.({ doc })}
  <div class={["mar-block-editor-content", view.cssClass]} style={contentStyle}>
    {@render before?.({ doc })}
    {#if shown.length}<Frontmatter entries={shown} />{/if}
    <div class="mar-block-surface" role="presentation" onclick={onSurfaceClick}>
      <BlockTree ids={visibleIds} />
    </div>
    {#if pageNumbering && !(pageNumbering.skipFirst && pageCount === 1)}
      <div
        class="mar-block-page-number"
        data-format={pageNumbering.format}
        data-position={pageNumbering.position}
        style:--mar-page-from={pageNumbering.from}
        style:--mar-page-count={pageCount}
      ></div>
    {/if}
    {#if stepped && steps}
      {@render steps({
        index: current,
        count: sectionCount(),
        previous: previousSection,
        next: nextSection,
        goTo: goToSection,
      })}
    {:else if stepped}
      <div class="mar-block-reader-steps">
        <button
          type="button"
          class="mar-block-reader-step-btn"
          title="Previous section"
          disabled={current === 0}
          onclick={previousSection}
        >
          <BlockIcon icon="chevron-left" />
        </button>
        <span class="mar-block-reader-step">{current + 1} / {sectionCount()}</span>
        <button
          type="button"
          class="mar-block-reader-step-btn"
          title="Next section"
          disabled={current >= sectionCount() - 1}
          onclick={nextSection}
        >
          <BlockIcon icon="chevron-right" />
        </button>
      </div>
    {/if}
    {@render after?.({ doc })}
  </div>
</div>

<style>
  .mar-block-reader-steps {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5em;
    padding-top: 0.75em;
    border-top: 1px solid var(--mar-surface-200);
  }

  .mar-block-reader-step-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.25em;
    border: none;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .mar-block-reader-step-btn:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .mar-block-reader-step {
    font-variant-numeric: tabular-nums;
    color: var(--mar-text-muted-color);
  }
</style>
