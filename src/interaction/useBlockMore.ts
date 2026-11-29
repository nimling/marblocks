import type { BlockEngine } from "../engine/BlockEngine";
import type { BlockId } from "../model/types";
import { getBlockOptions } from "./blockOptions";

const MORE_ID = "be-block-more";

export const openBlockMenu = (
  engine: BlockEngine,
  blockIds: BlockId[],
  anchorEl: HTMLElement,
  onClose?: () => void,
): void => {
  const options = getBlockOptions(engine, blockIds);
  if (!options.length) return;
  engine.config.onOpenOverlay?.({
    id: MORE_ID,
    type: "blockMenu",
    anchor: anchorEl,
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
