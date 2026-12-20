import type { Delta, MarBlock } from "../model/types";
import type { RenderAttrs } from "../render/renderTypes";
import { blockAttrs } from "../render/nodeProps";
import { serializeInline } from "../render/inline";
import type { ReaderEngine } from "./engine";

const TRAILING_FILLER = '<br data-filler="true">';

export type MountReaderIcon = (host: HTMLElement, icon: string) => () => void;

export const readerTextAttrs = (block: MarBlock, headingNumber?: string): RenderAttrs => ({
  ...blockAttrs(block, "mar-be-text mar-block-edit-block"),
  "data-heading-number": headingNumber,
  contenteditable: "false",
  spellcheck: "false",
});

/** The html a text block is read as, with a trailing filler so an empty line keeps its height. */
export const readerTextHtml = (block: MarBlock, mentionTypes?: string[]): string => {
  const content: Delta = Array.isArray(block.content) ? block.content : [];
  const html = serializeInline(content, true, mentionTypes);
  return html && !html.endsWith("<br>") ? html : `${html}${TRAILING_FILLER}`;
};

/** Paints the text of a block into its element and mounts the mention icons, for a drawing that owns the element. */
export const createReaderText = (engine: ReaderEngine, mountIcon?: MountReaderIcon) => {
  let host: HTMLElement | null = null;
  let unmounts: (() => void)[] = [];

  const clear = (): void => {
    for (const unmount of unmounts) unmount();
    unmounts = [];
  };

  const mountIcons = (): void => {
    if (!host || !mountIcon) return;
    host.querySelectorAll<HTMLElement>(".mar-be-mention-icon").forEach((slot) => {
      const mention = slot.closest<HTMLElement>('[data-type="mention"]');
      unmounts.push(mountIcon(slot, mention?.getAttribute("data-icon") || "at"));
    });
  };

  return {
    update: (el: HTMLElement | null, block: MarBlock): void => {
      host = el;
      if (!el) return;
      const next = readerTextHtml(block, engine.config.mentionTypes);
      if (el.innerHTML === next) return;
      clear();
      el.innerHTML = next;
      mountIcons();
    },
    destroy: clear,
  };
};
