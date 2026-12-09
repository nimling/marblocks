import type { BlockEngine } from "../engine/BlockEngine";
import type { BlockId } from "../model/types";
import { getBlockOptions } from "./blockOptions";
import { overlayAnchor } from "./dom";

const MORE_ID = "be-block-more";

export const openBlockMenu = (
  engine: BlockEngine,
  blockIds: BlockId[],
  anchorEl: HTMLElement,
  onClose?: () => void,
): void => {
  const spec = engine.config.blockOptions;
  const own = getBlockOptions(engine, blockIds).filter((option) => !spec?.exclude?.includes(option.title));
  const options = spec?.extend ? spec.extend(own, { engine, blockIds }) : own;
  if (!options.length) return;
  engine.config.onOpenOverlay?.({
    id: MORE_ID,
    type: "blockMenu",
    anchor: overlayAnchor(anchorEl, MORE_ID, anchorEl.getBoundingClientRect()),
    placement: { side: "bottom", align: "start", offset: 4 },
    backdrop: "invisible",
    dismissOnEscape: false,
    props: { options, count: blockIds.length },
    on: {
      close: () => {
        engine.config.onCloseOverlay?.(MORE_ID);
        onClose?.();
      },
    },
  });
};
