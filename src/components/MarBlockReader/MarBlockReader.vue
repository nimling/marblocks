<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { contentString, createBlockEditor } from "@/index";
import type { BlockEngine } from "@/engine/BlockEngine";
import type { EditorConfig, EditorOverlay } from "@/engine/config";
import type {
  FrontmatterEntry,
  MarContentType,
  MarDocument,
  MarDocumentType,
} from "@/model/types";
import { setFrontmatter } from "@/ops/blocks";
import { BlockTree } from "@/render/BlockTree";
import { resolveBlockPart } from "@/render/views/registry";
import { mentionDeclared } from "@/serialize/htmlSerialize";
import type * as Y from "yjs";
import { createYBinding, type YBinding } from "@/collab/yBinding";
import type { CollabProvider } from "@/collab/provider";
import { useMention } from "@/interaction/useMention";
import type {
  MarArticleBlockRef,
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
  ydoc,
  provider,
  collabField,
  user,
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
  headingNumbering,
} = defineProps<{
  /** Document content as a json MarDocument, or as a string read per contentType. */
  modelValue?: MarDocument | string;
  /** How a string modelValue is read. */
  contentType?: MarContentType;
  /** Document type; a template sets the edit modes and a document enforces them. */
  type?: MarDocumentType;
  /** Renders an engine the host created instead of creating one; every other content, collaboration and callback prop is then left to that engine. */
  engine?: BlockEngine | null;
  /** Yjs document that keeps the surface live while reading. */
  ydoc?: Y.Doc;
  /** Awareness and sync provider for the collaboration binding. */
  provider?: CollabProvider | null;
  /** Yjs field the collaboration binding attaches to. */
  collabField?: string;
  /** Local identity published on the awareness state. */
  user?: { name: string; color: string };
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
  /** Controls automatic heading numbering. */
  headingNumbering?: MarBlockHeadingNumbering;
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
  properties?: (props: {
    entries: FrontmatterEntry[];
    editable: boolean;
    change: (entries: FrontmatterEntry[]) => void;
    engine: BlockEngine;
  }) => unknown;
  after?: (props: { engine: BlockEngine }) => unknown;
  steps?: (props: {
    index: number;
    count: number;
    previous: () => void;
    next: () => void;
    goTo: (index: number) => void;
  }) => unknown;
}>();

const engine =
  hostEngine ??
  createBlockEditor({
    content: modelValue,
    editable: false,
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
    onOpenOverlay: (overlay) => emit("open-overlay", overlay),
    onCloseOverlay: (id) => emit("close-overlay", id),
    onNotify: (severity, summary, detail, timeoutMs) =>
      emit("notify", severity, summary, detail, timeoutMs),
    onOpenRecording: (recId) => emit("open-recording", recId),
    onOpenMention: (mention) => {
      if (!mentionDeclared(mention.type, mentionTypes)) return;
      emit("open-mention", mention);
    },
    onOpenPageBlock: (assetId) => emit("open-page-block", assetId),
    onOpenArticle: (articleId) => emit("open-article", articleId),
  });

let binding: YBinding | null = null;
if (!hostEngine && ydoc) {
  binding = createYBinding(engine, {
    ydoc,
    field: collabField ?? "default",
    provider: provider ?? null,
    user,
  });
}

onBeforeUnmount(() => {
  binding?.destroy();
  binding = null;
});

watch(
  () => modelValue,
  (value) => {
    if (hostEngine || binding) return;
    if (contentString(value) !== engine.getValue()) engine.setContent(value ?? "");
  },
);

watch(
  () => headingNumbering,
  (value) => {
    if (hostEngine || !value) return;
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

const { bind: bindMention } = useMention(engine, surfaceEl);

onMounted(bindMention);

const documentWidth = computed(() => engine.doc.value.width || undefined);
const numbering = computed(() => engine.doc.value.page?.numbering ?? null);
const documentPadding = computed(() => {
  const padding = engine.doc.value.page?.padding;
  return padding === undefined ? undefined : `${padding / 16}rem`;
});
const frontmatter = computed(() => engine.doc.value.frontmatter ?? []);
const setProperties = (next: FrontmatterEntry[]): void =>
  engine.dispatch((doc) => setFrontmatter(doc, next));
const pageCount = computed(
  () =>
    engine.doc.value.root.filter(
      (id) => engine.doc.value.blocks[id]?.kind === "break",
    ).length + 1,
);

const sections = computed(() =>
  engine.doc.value.root.filter(
    (id) => engine.doc.value.blocks[id]?.kind === "section",
  ),
);
const stepped = computed(() =>
  sections.value.some((id) => engine.doc.value.blocks[id]?.read === "section"),
);
const sectionCount = computed(() => (stepped.value ? sections.value.length : 0));
const sectionIndex = ref(0);

const goToSection = (index: number): void => {
  const last = sections.value.length - 1;
  if (last < 0) return;
  sectionIndex.value = Math.min(Math.max(index, 0), last);
};
const nextSection = (): void => goToSection(sectionIndex.value + 1);
const previousSection = (): void => goToSection(sectionIndex.value - 1);

const visibleIds = computed(() => {
  if (!stepped.value) return engine.doc.value.root;
  const current = sections.value[sectionIndex.value];
  return current ? [current] : [];
});

watch(
  [sectionIndex, sectionCount],
  ([index, count]) => {
    if (count && index > count - 1) {
      sectionIndex.value = count - 1;
      return;
    }
    if (stepped.value) emit("section-change", { index, count });
  },
  { immediate: true },
);

const partOf = (type: "icon" | "propertyTable") => resolveBlockPart(type)?.component;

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
      :style="{ '--mar-block-width': documentWidth, '--mar-block-inset': documentPadding }"
    >
      <slot name="before" :engine="engine" />
      <slot
        v-if="$slots.properties"
        name="properties"
        :entries="frontmatter"
        :editable="false"
        :change="setProperties"
        :engine="engine"
      />
      <component
        :is="partOf('propertyTable')"
        v-else-if="frontmatter.length && partOf('propertyTable')"
        :entries="frontmatter"
      />
      <div ref="surfaceEl" class="mar-block-surface">
        <BlockTree :ids="visibleIds" :engine="engine" />
      </div>
      <div
        v-if="numbering && !(numbering.skipFirst && pageCount === 1)"
        class="mar-block-page-number"
        :data-format="numbering.format"
        :data-position="numbering.position"
        :style="{
          '--mar-page-from': numbering.from,
          '--mar-page-count': pageCount,
        }"
      />
      <template v-if="stepped">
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

<style scoped>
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
