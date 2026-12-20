// @vitest-environment jsdom
import { describe, it } from "vitest";
import { StrictMode, act, createElement, createRef } from "react";
import { createRoot } from "react-dom/client";
import { MarBlockEditor, type MarBlockEditorHandle } from "@/react";
import { editorContract, HOST, SOURCE } from "./editorContract";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the React editor", () => {
  it("draws, edits, reads and takes a new value", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    const editor = createRef<MarBlockEditorHandle>();
    const changes: string[] = [];
    const state = { value: SOURCE, mode: "edit" as "edit" | "read", showFrontmatter: undefined as boolean | undefined };
    const settle = async (): Promise<void> => {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
    const render = async (): Promise<void> => {
      await act(async () => {
        root.render(
          createElement(
            StrictMode,
            null,
            createElement(MarBlockEditor, {
              ref: editor,
              value: state.value,
              mode: state.mode,
              showFrontmatter: state.showFrontmatter,
              contentType: "markdown",
              ...HOST,
              onChange: (next: string) => changes.push(next),
            }),
          ),
        );
      });
      await settle();
    };
    await render();
    await editorContract({
      host,
      engine: () => (editor.current as MarBlockEditorHandle).engine,
      changes,
      settle,
      setMode: async (next) => {
        state.mode = next;
        await render();
      },
      setValue: async (next) => {
        state.value = next;
        await render();
      },
      setShowFrontmatter: async (next: boolean | undefined) => {
        state.showFrontmatter = next;
        await render();
      },
      unmount: () => act(() => root.unmount()),
    });
  });
});
