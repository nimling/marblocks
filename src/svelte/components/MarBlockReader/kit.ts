import type { Component } from "svelte";
import type { BlockReaderContext } from "./reader";
import type { portal } from "../../utils/portal";
import type { contentShapeOf } from "@/model/schema";
import type { childIds } from "@/model/tree";
import type { deltaText } from "@/model/delta";
import type { mediaFraming } from "@/render/mediaFrame";

/** What a Svelte view of a block plugin is handed besides its block: the reader's own context, components and helpers. The view imports none of them, so a plugin carries no second copy of the reader. */
export interface BlockViewKit {
  ctx: BlockReaderContext;
  BlockIcon: Component<any>;
  BlockTree: Component<any>;
  portal: typeof portal;
  childIds: typeof childIds;
  deltaText: typeof deltaText;
  contentShapeOf: typeof contentShapeOf;
  mediaFraming: typeof mediaFraming;
}
