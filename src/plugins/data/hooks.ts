import type { BlockReadAs, BlockViewOptions } from "../types";

/** The page block reads as a link to its page: it has no source of its own to show as a block. */
export const dataReadAs: Record<string, BlockReadAs> = {
  pageBlock: {
    meta: (block) => ({ icon: String(block.options.icon ?? "") || "file", label: String(block.options.label ?? "") || "Page", href: "" }),
    hasSource: () => true,
  },
};

/** What the registered views of the data kinds are given from the host's config. */
export const dataViewOptions: Record<string, BlockViewOptions> = {
  pageBlock: (c) => ({
    onOpen: (id: string) => c.onOpenPageBlock?.(id),
    onRename: (id: string, label: string) => c.onRenamePageBlock?.(id, label),
    searchPages: c.searchPages,
    createPageBlock: c.createPageBlock,
  }),
  article: (c) => ({
    onOpen: (id: string) => c.onOpenArticle?.(id),
    searchArticles: c.searchArticles,
    resolveArticle: c.resolveArticle,
  }),
  poll: (c) => ({ create: c.createPoll, resolve: c.resolvePoll, vote: c.votePoll, update: c.updatePoll }),
  countdown: (c) => ({ labels: c.countdownLabels }),
};
