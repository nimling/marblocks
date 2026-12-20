<script setup lang="ts">
import { getCurrentInstance, computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { contentString } from "@/serialize/json";
import type { BlockEngine } from "@/engine/BlockEngine";
import { createMountedEngine, updateMountedEngine, type MountedCollab, type MountedEngineOptions } from "@/engine/editor";
import type { EditorConfig, EditorOverlay } from "@/engine/config";
import type {
  MarContentType,
  MarDocument,
  MarDocumentType,
} from "@/model/types";
import { BlockTree } from "@/render/BlockTree";
import { documentView, visibleRoot } from "@/render/documentView";
import { frontmatterRows } from "@/render/frontmatterView";
import { shownFrontmatter } from "@/render/documentView";
import { resolveBlockPart } from "@/render/views/registry";
import { createReaderSurface } from "@/interaction/editorSurface";
import type {
  MarArticleBlockRef,
  MarGuardedBlock,
  MarBlockHeadingNumbering,
  MarBlockLinkPreview,
  MarPollData,
  MarCountdownLabels,
} from "@/types/marBlockEditor.types";

const {
  modelValue = "",
  contentType = "json",
  type,
  engine: hostEngine,
  collab,
  openAsset,
  mentionTypes,
  resolveLinkPreview,
  resolveArticle,
  resolvePoll,
  votePoll,
  countdownLabels,
  audioSocketUrl,
  createAudioSocket,
  resolveRecordingUrl,
  resolveWeather,
  readonlyDisplay,
  resolveGuarded,
  headingNumbering,
  overlayTo,
  showFrontmatter = undefined,
} = defineProps<{
  /** Document content as a json MarDocument, or as a string read per contentType. */
  modelValue?: MarDocument | string;
  /** How a string modelValue is read. */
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
  /** Where the built in overlays are mounted. Each one sits on its anchor inside the editor by default. */
  overlayTo?: string | HTMLElement;
  /** Draws the document front matter as a table above the blocks. Hidden by default, or as the document options say. */
  showFrontmatter?: boolean;
}>();

const emit = defineEmits<{
  "open-page-block": [assetId: string];
  "open-article": [articleId: string];
  "open-mention": [mention: { id: string; type: string; href: string }];
  "open-recording": [recId: string];
  "section-change": [state: { index: number; count: number }];
  "open-overlay": [overlay: EditorOverlay];
  "close-overlay": [id: string];
  notify: [severity: "success", summary: string, detail?: string, timeoutMs?: number];
}>();

defineSlots<{
  aside?: (props: { engine: BlockEngine }) => unknown;
  before?: (props: { engine: BlockEngine }) => unknown;
  after?: (props: { engine: BlockEngine }) => unknown;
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
  openAsset,
  mentionTypes,
  resolveLinkPreview: resolveLinkPreview as EditorConfig["resolveLinkPreview"],
  resolveArticle,
  resolvePoll: resolvePoll as EditorConfig["resolvePoll"],
  votePoll: votePoll as EditorConfig["votePoll"],
  countdownLabels,
  audioSocketUrl,
  createAudioSocket,
  resolveRecordingUrl,
  resolveWeather,
  readonlyDisplay,
  resolveGuarded,
  onOpenOverlay: hostOverlays ? (overlay) => emit("open-overlay", overlay) : undefined,
  onCloseOverlay: (id) => emit("close-overlay", id),
  onNotify: (severity, summary, detail, timeoutMs) =>
    emit("notify", severity, summary, detail, timeoutMs),
  onOpenRecording: (recId) => emit("open-recording", recId),
  onOpenMention: (mention) => emit("open-mention", mention),
  onOpenPageBlock: (assetId) => emit("open-page-block", assetId),
  onOpenArticle: (articleId) => emit("open-article", articleId),
});
const mounted = createMountedEngine({ ...options(), content: modelValue, editable: false });
watch(options, (next) => updateMountedEngine(mounted, next));
const { engine, binding } = mounted;

watch(
  () => overlayTo,
  (value) => {
    mounted.overlayTo = value;
  },
);

const surface = createReaderSurface(engine);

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
  () => headingNumbering,
  (value) => {
    if (mounted.hosted || !value) return;
    if (
      value.enabled !== engine.numbering.value.enabled ||
      value.startLevel !== engine.numbering.value.startLevel
    ) {
      engine.setNumbering(value.enabled, value.startLevel);
    }
  },
  { immediate: true },
);

const surfaceEl = ref<HTMLElement | null>(null);

onMounted(() => surface.bind(surfaceEl.value));

const view = computed(() => documentView(engine.doc.value));
const shown = computed(() => shownFrontmatter(view.value, showFrontmatter));

const sectionCount = computed(() => (view.value.stepped ? view.value.sections.length : 0));
const sectionIndex = ref(0);

const goToSection = (index: number): void => {
  const last = view.value.sections.length - 1;
  if (last < 0) return;
  sectionIndex.value = Math.min(Math.max(index, 0), last);
};
const nextSection = (): void => goToSection(sectionIndex.value + 1);
const previousSection = (): void => goToSection(sectionIndex.value - 1);

const visibleIds = computed(() => visibleRoot(engine.doc.value, view.value, sectionIndex.value));

watch(
  [sectionIndex, sectionCount],
  ([index, count]) => {
    if (count && index > count - 1) {
      sectionIndex.value = count - 1;
      return;
    }
    if (view.value.stepped) emit("section-change", { index, count });
  },
  { immediate: true },
);

const partOf = (type: "icon") => resolveBlockPart(type)?.component;

defineExpose({
  engine,
  sectionIndex,
  sectionCount,
  goToSection,
  nextSection,
  previousSection,
});
</script>

<template>
  <div class="mar-block-editor mar-block-editor-readonly mar-block-reader">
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
      <div ref="surfaceEl" class="mar-block-surface">
        <BlockTree :ids="visibleIds" :engine="engine" />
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
      <template v-if="view.stepped">
        <slot
          v-if="$slots.steps"
          name="steps"
          :index="sectionIndex"
          :count="sectionCount"
          :previous="previousSection"
          :next="nextSection"
          :go-to="goToSection"
        />
        <div v-else class="mar-block-reader-steps">
          <button
            type="button"
            class="mar-block-reader-step-btn"
            title="Previous section"
            :disabled="sectionIndex === 0"
            @click="previousSection"
          >
            <component :is="partOf('icon')" v-if="partOf('icon')" icon="chevron-left" />
            <span v-else aria-hidden="true">‹</span>
          </button>
          <span class="mar-block-reader-step">{{ sectionIndex + 1 }} / {{ sectionCount }}</span>
          <button
            type="button"
            class="mar-block-reader-step-btn"
            title="Next section"
            :disabled="sectionIndex >= sectionCount - 1"
            @click="nextSection"
          >
            <component :is="partOf('icon')" v-if="partOf('icon')" icon="chevron-right" />
            <span v-else aria-hidden="true">›</span>
          </button>
        </div>
      </template>
      <slot name="after" :engine="engine" />
    </div>
  </div>
</template>
