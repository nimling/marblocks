// @vitest-environment jsdom
import { beforeAll, describe, it } from "vitest";
import { flushSync, mount, unmount } from "svelte";
import { MarBlockEditor } from "@/svelte";
import type { BlockEngine } from "@/engine/BlockEngine";
import { editorContract, HOST, SOURCE } from "./editorContract";
import { loadAllSvelteViews } from "./svelteViews";

describe("the Svelte editor", () => {
  beforeAll(loadAllSvelteViews);

  it("draws, edits, reads and takes a new value", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const changes: string[] = [];
    const props = $state({
      value: SOURCE,
      mode: "edit" as "edit" | "read",
      showFrontmatter: undefined as boolean | undefined,
      contentType: "markdown" as const,
      ...HOST,
      onchange: (next: string) => changes.push(next),
    });
    const app = mount(MarBlockEditor, { target: host, props });
    const settle = async (): Promise<void> => {
      flushSync();
      await new Promise((resolve) => setTimeout(resolve, 0));
      flushSync();
    };
    await editorContract({
      host,
      engine: () => (app as { getEngine: () => BlockEngine }).getEngine(),
      changes,
      settle,
      setMode: async (next) => {
        props.mode = next;
        await settle();
      },
      setValue: async (next) => {
        props.value = next;
        await settle();
      },
      setShowFrontmatter: async (next: boolean | undefined) => {
        props.showFrontmatter = next;
        await settle();
      },
      unmount: () => void unmount(app),
    });
  });
});
