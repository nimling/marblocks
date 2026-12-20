// @vitest-environment jsdom
import { describe, it } from "vitest";
import { mountBlockReader } from "@/element/reader";
import { readerContract, readerDocument, type MountedReader } from "./readerContract";

describe("the element reader", () => {
  it("draws a document read only", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const opened: MountedReader["opened"] = [];
    const reader = mountBlockReader(host, {
      value: readerDocument(),
      onOpenMention: (mention) => opened.push(mention),
    });
    const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
    await readerContract({
      host,
      opened,
      settle,
      setValue: async (value) => {
        reader.update({ contentType: "markdown", value });
        await settle();
      },
      setShowFrontmatter: async (showFrontmatter) => {
        reader.update({ showFrontmatter });
        await settle();
      },
      unmount: () => reader.destroy(),
    });
  });
});
