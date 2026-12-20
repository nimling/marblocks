// @vitest-environment jsdom
import { beforeAll, describe, it } from "vitest";
import { flushSync, mount, unmount } from "svelte";
import { MarBlockReader } from "@/svelte/reader";
import { readerContract, readerDocument, type MountedReader } from "./readerContract";
import { loadAllSvelteViews } from "./svelteViews";

describe("the Svelte reader", () => {
  beforeAll(loadAllSvelteViews);

  it("draws a document read only", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const opened: MountedReader["opened"] = [];
    const props = $state({
      value: readerDocument() as unknown,
      contentType: "json" as "json" | "markdown",
      showFrontmatter: undefined as boolean | undefined,
      onopenmention: (mention: MountedReader["opened"][number]) => opened.push(mention),
    });
    const app = mount(MarBlockReader, { target: host, props: props as never });
    const settle = async (): Promise<void> => {
      flushSync();
      await new Promise((resolve) => setTimeout(resolve, 0));
      flushSync();
    };
    await readerContract({
      host,
      opened,
      settle,
      setValue: async (next) => {
        props.contentType = "markdown";
        props.value = next;
        await settle();
      },
      setShowFrontmatter: async (next) => {
        props.showFrontmatter = next;
        await settle();
      },
      unmount: () => void unmount(app),
    });
  });
});
