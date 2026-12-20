// @vitest-environment jsdom
import { describe, it } from "vitest";
import { createApp, h, nextTick, ref } from "vue";
import { MarBlockReader } from "@/reader";
import { readerContract, readerDocument, type MountedReader } from "./readerContract";

describe("the Vue reader", () => {
  it("draws a document read only", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const value = ref<unknown>(readerDocument());
    const contentType = ref<"json" | "markdown">("json");
    const showFrontmatter = ref<boolean | undefined>(undefined);
    const opened: MountedReader["opened"] = [];
    const app = createApp({
      render: () =>
        h(MarBlockReader, {
          modelValue: value.value as never,
          contentType: contentType.value,
          showFrontmatter: showFrontmatter.value,
          onOpenMention: (mention: MountedReader["opened"][number]) => opened.push(mention),
        }),
    });
    app.mount(host);
    const settle = async (): Promise<void> => {
      await nextTick();
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    await readerContract({
      host,
      opened,
      settle,
      setValue: async (next) => {
        contentType.value = "markdown";
        value.value = next;
        await settle();
      },
      setShowFrontmatter: async (next) => {
        showFrontmatter.value = next;
        await settle();
      },
      unmount: () => app.unmount(),
    });
  });
});
