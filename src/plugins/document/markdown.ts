import type { MarkdownHooks } from "../../formats/markdownHooks";

export const documentMarkdown: MarkdownHooks = {
  write: {
    break: { standard: () => "" },
  },
};
