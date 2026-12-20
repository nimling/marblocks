// @vitest-environment jsdom
import { describe, it } from "vitest";
import { createApp, h, nextTick, ref } from "vue";
import { MarBlockEditor } from "@/index";
import type { BlockEngine } from "@/engine/BlockEngine";
import { editorContract, HOST, SOURCE } from "./editorContract";

describe("the Vue editor", () => {
  it("draws, edits, reads and takes a new value", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const value = ref(SOURCE);
    const mode = ref<"edit" | "read">("edit");
    const showFrontmatter = ref<boolean | undefined>(undefined);
    const changes: string[] = [];
    const editor = ref<{ engine: BlockEngine } | null>(null);
    const app = createApp({
      render: () =>
        h(MarBlockEditor, {
          ref: editor,
          modelValue: value.value,
          mode: mode.value,
          showFrontmatter: showFrontmatter.value,
          contentType: "markdown",
          ...HOST,
          onChange: (next: string) => changes.push(next),
        }),
    });
    app.mount(host);
    const settle = async (): Promise<void> => {
      await nextTick();
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    await editorContract({
      host,
      engine: () => (editor.value as { engine: BlockEngine }).engine,
      changes,
      settle,
      setMode: async (next) => {
        mode.value = next;
        await settle();
      },
      setValue: async (next) => {
        value.value = next;
        await settle();
      },
      setShowFrontmatter: async (next: boolean | undefined) => {
        showFrontmatter.value = next;
        await settle();
      },
      unmount: () => app.unmount(),
    });
  });
});
