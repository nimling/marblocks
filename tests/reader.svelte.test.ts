// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import { flushSync, mount, unmount } from "svelte";
import { MarBlockReader } from "@/svelte/reader";
import { makeBlock, makeDocument } from "@/model/schema";
import { readerContract, readerDocument, type MountedReader } from "./readerContract";
import { loadAllSvelteViews } from "./svelteViews";

describe("the Svelte reader", () => {
  beforeAll(loadAllSvelteViews);

  it("draws an image with the class its block carries and the size its settings set", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const image = { ...makeBlock("image", { src: "https://example.test/a.png", size: "small" }), attr: { class: "host-note" } };
    const app = mount(MarBlockReader, {
      target: host,
      props: { value: makeDocument([image.id], { [image.id]: image }), contentType: "json" } as never,
    });
    await vi.waitFor(() => {
      flushSync();
      const drawn = host.querySelector(`[data-block-id="${image.id}"]`);
      expect(drawn?.classList.contains("host-note")).toBe(true);
      expect(drawn?.classList.contains("mar-be-media-small")).toBe(true);
    });
    unmount(app);
    host.remove();
  });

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
