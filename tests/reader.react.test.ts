// @vitest-environment jsdom
import { describe, it } from "vitest";
import { StrictMode, act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MarBlockReader } from "@/react/reader";
import { readerContract, readerDocument, type MountedReader } from "./readerContract";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the React reader", () => {
  it("draws a document read only", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    const opened: MountedReader["opened"] = [];
    const state = { value: readerDocument() as unknown, contentType: "json" as "json" | "markdown", showFrontmatter: undefined as boolean | undefined };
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
            createElement(MarBlockReader, {
              value: state.value as never,
              contentType: state.contentType,
              showFrontmatter: state.showFrontmatter,
              onOpenMention: (mention: MountedReader["opened"][number]) => opened.push(mention),
            }),
          ),
        );
      });
      await settle();
    };
    await render();
    await readerContract({
      host,
      opened,
      settle,
      setValue: async (next) => {
        state.contentType = "markdown";
        state.value = next;
        await render();
      },
      setShowFrontmatter: async (next) => {
        state.showFrontmatter = next;
        await render();
      },
      unmount: () => act(() => root.unmount()),
    });
  });
});
