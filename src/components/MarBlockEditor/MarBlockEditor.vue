<script setup lang="ts">
import { getCurrentInstance, computed, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { contentString } from "@/serialize/json";
import type { BlockEngine } from "@/engine/BlockEngine";
import { createMountedEngine, updateMountedEngine, type MountedCollab, type MountedEngineOptions } from "@/engine/editor";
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
import { BlockTree } from "@/render/BlockTree";
import { documentView } from "@/render/documentView";
import { frontmatterRows } from "@/render/frontmatterView";
import { shownFrontmatter } from "@/render/documentView";
import { resolveBlockPart } from "@/render/views/registry";
import RemoteCursors from "@/render/RemoteCursors.vue";
import { createEditorSurface } from "@/interaction/editorSurface";
import MarBlockReader from "../MarBlockReader";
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

const {
  modelValue = "",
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
  showFrontmatter = undefined,
} = defineProps<{
  /** Document content as a json MarDocument, or as a string read per contentType. */
  modelValue?: MarDocument | string;
  /** Whether the document is authored or read, switched live. */
  mode?: MarDocumentMode;
  /** How a string modelValue is read and emitted. */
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
  /** Draws the document front matter as a table above the blocks, in the editor and in read mode. Hidden by default, or as the document options say. */
  showFrontmatter?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
  change: [value: string];
  "section-change": [state: { index: number; count: number }];
  "char-diff": [diff: number];
  "open-article": [articleId: string];
  "open-page-block": [assetId: string];
  "create-page-block": [assetId: string];
  "rename-page-block": [payload: { assetId: string; label: string }];
  "open-mention": [mention: { id: string; type: string; href: string }];
  "open-recording": [recId: string];
  "update:headingNumbering": [value: MarBlockHeadingNumbering];
  "open-overlay": [overlay: EditorOverlay];
  "close-overlay": [id: string];
  notify: [severity: "success", summary: string, detail?: string, timeoutMs?: number];
}>();

defineSlots<{
  aside?: (props: { engine: BlockEngine }) => unknown;
  before?: (props: { engine: BlockEngine }) => unknown;
  after?: (props: { engine: BlockEngine }) => unknown;
  handle?: (props: {
    blockId: string;
    locked: boolean;
    dragStart: (e: PointerEvent) => void;
    openMenu: (e: MouseEvent) => void;
  }) => unknown;
  steps?: (props: {
    index: number;
    count: number;
    previous: () => void;
    next: () => void;
    goTo: (index: number) => void;
  }) => unknown;
}>();

const hostOverlays = !!getCurrentInstance()?.vnode.props?.onOpenOverlay;

const options = (): MountedEngineOptions => ({
  overlayTo,
  engine: hostEngine,
  collab,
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
  onUpdate: (value) => {
    emit("update:modelValue", value);
    emit("change", value);
  },
  onCharDiff: (delta) => emit("char-diff", delta),
  onOpenOverlay: hostOverlays ? (overlay) => emit("open-overlay", overlay) : undefined,
  onCloseOverlay: (id) => emit("close-overlay", id),
  onNotify: (severity, summary, detail, timeoutMs) =>
    emit("notify", severity, summary, detail, timeoutMs),
  onOpenRecording: (recId) => emit("open-recording", recId),
  onOpenMention: (mention) => emit("open-mention", mention),
  onOpenPageBlock: (assetId) => emit("open-page-block", assetId),
  onRenamePageBlock: (assetId, label) =>
    emit("rename-page-block", { assetId, label }),
  onCreatePageBlock: (assetId) => emit("create-page-block", assetId),
  onOpenArticle: (articleId) => emit("open-article", articleId),
});
const mounted = createMountedEngine({ ...options(), content: modelValue, editable: mode === "edit" });
watch(options, (next) => updateMountedEngine(mounted, next));
const { engine, binding } = mounted;

watch(
  () => overlayTo,
  (value) => {
    mounted.overlayTo = value;
  },
);

const surface = createEditorSurface(engine, {
  shortcuts: () => shortcuts,
  clipboard: () => clipboard,
});
const { hover, drag } = surface;

onBeforeUnmount(() => {
  surface.destroy();
  mounted.destroy();
});

watch(
  () => modelValue,
  (value) => {
    if (mounted.hosted || binding) return;
    if (contentString(value) !== engine.getValue()) engine.setContent(value ?? "");
  },
);

watch(
  () => mode,
  (value) => engine.setEditable(value !== "read"),
);

watch(
  () => headingNumbering,
  (value) => {
    if (!value) return;
    if (
      value.enabled !== engine.numbering.value.enabled ||
      value.startLevel !== engine.numbering.value.startLevel
    ) {
      engine.setNumbering(value.enabled, value.startLevel);
    }
  },
  { immediate: true },
);

watch(
  () => engine.numbering.value,
  (value) =>
    emit("update:headingNumbering", {
      enabled: value.enabled,
      startLevel: value.startLevel,
    }),
);

const surfaceEl = ref<HTMLElement | null>(null);
const frameEl = ref<HTMLElement | null>(null);

watch(
  surfaceEl,
  (el) => {
    if (el) surface.bind(el, frameEl.value);
  },
  { flush: "post" },
);

const view = computed(() => documentView(engine.doc.value));
const shown = computed(() => shownFrontmatter(view.value, showFrontmatter));

const partOf = (type: "icon") => resolveBlockPart(type)?.component;

const editor = shallowRef<BlockEngine>(engine);

const readerRef = ref<InstanceType<typeof MarBlockReader> | null>(null);

defineExpose({
  engine,
  editor,
  sectionIndex: computed(() => readerRef.value?.sectionIndex ?? 0),
  sectionCount: computed(() => readerRef.value?.sectionCount ?? 0),
  goToSection: (index: number): void => readerRef.value?.goToSection(index),
  nextSection: (): void => readerRef.value?.nextSection(),
  previousSection: (): void => readerRef.value?.previousSection(),
  getContent: (contentType: string, options?: Record<string, unknown>): string => engine.getContent(contentType, options),
  startExternalDrag: surface.startExternalDrag,
});
</script>

<template>
  <MarBlockReader
    v-if="!engine.editable.value"
    ref="readerRef"
    :engine="engine"
    :show-frontmatter="showFrontmatter"
    @section-change="emit('section-change', $event)"
  >
    <template v-if="$slots.aside" #aside>
      <slot name="aside" :engine="engine" />
    </template>
    <template v-if="$slots.before" #before>
      <slot name="before" :engine="engine" />
    </template>
    <template v-if="$slots.after" #after>
      <slot name="after" :engine="engine" />
    </template>
    <template v-if="$slots.steps" #steps="scope">
      <slot name="steps" v-bind="scope" />
    </template>
  </MarBlockReader>

  <div v-else ref="frameEl" class="mar-block-editor">
    <slot name="aside" :engine="engine" />
    <div
      class="mar-block-editor-content"
      :class="view.cssClass"
      :style="{ '--mar-block-width': view.width, ...view.cssVars }"
    >
      <slot name="before" :engine="engine" />
      <dl v-if="shown.length" class="mar-frontmatter">
        <div v-for="row in frontmatterRows(shown)" :key="row.key" class="mar-frontmatter-row" :data-kind="row.kind">
          <dt class="mar-frontmatter-key">{{ row.key }}</dt>
          <dd class="mar-frontmatter-value">
            <template v-if="row.kind === 'list'"><span v-for="item in row.items" :key="item" class="mar-frontmatter-item">{{ item }}</span></template>
            <template v-else>{{ row.text }}</template>
          </dd>
        </div>
      </dl>
      <div
        ref="surfaceEl"
        class="mar-block-surface"
        :class="{ 'mar-block-surface-empty': view.empty }"
      >
        <BlockTree :ids="engine.doc.value.root" :engine="engine" />
        <RemoteCursors v-if="binding" :peers="binding.peers.value" :host="surfaceEl" />
      </div>
      <div
        v-if="view.numbering && view.pageNumber"
        class="mar-block-page-number"
        :data-format="view.numbering.format"
        :data-position="view.numbering.position"
        :style="{
          '--mar-page-from': view.numbering.from,
          '--mar-page-count': view.pageCount,
        }"
      />
      <slot name="after" :engine="engine" />
    </div>

    <div
      v-if="surface.handleVisible() && hover.hoveredId.value"
      class="mar-block-handle-group"
      contenteditable="false"
      :style="{ top: `${hover.top.value}px`, left: `${hover.left.value}px` }"
      @pointerenter="hover.overHandle.value = true"
      @pointerleave="hover.overHandle.value = false"
    >
      <slot
        v-if="$slots.handle"
        name="handle"
        :block-id="hover.hoveredId.value"
        :locked="surface.hoveredLocked()"
        :drag-start="surface.dragStart"
        :open-menu="surface.openMenu"
      />
      <button
        v-else
        type="button"
        title="Options, drag to move"
        class="mar-block-handle-more"
        @pointerdown="surface.dragStart"
        @click="surface.openMenu"
      >
        <component :is="partOf('icon')" v-if="partOf('icon')" icon="more-vert" />
        <span v-else aria-hidden="true">⋮</span>
      </button>
    </div>

    <Teleport :to="dragGhostTo">
      <div
        v-if="drag.dragging.value && drag.ghostHtml.value"
        class="mar-block-drag-ghost"
        :class="{ 'mar-block-drag-ghost-chip': drag.ghostChip.value }"
        :style="{
          top: `${drag.ghostY.value + 6}px`,
          left: `${drag.ghostX.value + 6}px`,
          width: 'max-content',
          maxWidth: '36.5714em',
        }"
        v-html="drag.ghostHtml.value"
      />
    </Teleport>
  </div>
</template>
