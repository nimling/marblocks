<script lang="ts">
  import { mount, unmount } from "svelte";
  import type { Delta, MarBlock } from "@/model/types";
  import { blockAttrs, blockTag } from "@/render/nodeProps";
  import { serializeInline } from "@/serialize/htmlSerialize";
  import type { IconType } from "@/types/icon.types";
  import { readerContext } from "./reader";
  import { resolveBlockPart } from "./views";

  const { block, headingNumber }: { block: MarBlock; headingNumber?: string } = $props();

  const ctx = readerContext();

  const html = $derived.by(() => {
    const content: Delta = Array.isArray(block.content) ? block.content : [];
    const out = serializeInline(content, true, ctx.mentionTypes);
    return out && !out.endsWith("<br>") ? out : `${out}<br data-filler="true">`;
  });

  let el = $state<HTMLElement>();

  $effect(() => {
    void html;
    const part = resolveBlockPart("icon");
    if (!el || !part) return;
    const icons = Array.from(el.querySelectorAll<HTMLElement>(".mar-be-mention-icon")).map((host) =>
      mount(part.component, {
        target: host,
        props: {
          icon: (host.closest('[data-type="mention"]')?.getAttribute("data-icon") || "at") as IconType,
        },
      }),
    );
    return () => {
      for (const icon of icons) void unmount(icon);
    };
  });
</script>

<svelte:element
  this={blockTag(block)}
  bind:this={el}
  {...blockAttrs(block, "mar-be-text mar-block-edit-block")}
  data-heading-number={headingNumber}
  contenteditable="false"
  spellcheck="false"
>{@html html}</svelte:element>
