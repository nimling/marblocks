// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { mountBlockEditor, registerBlockPart } from "@/element";
import { editorContract, SOURCE } from "./editorContract";

describe("the element editor", () => {
  it("draws, edits, reads and takes a new value", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const changes: string[] = [];
    const editor = mountBlockEditor(host, {
      value: SOURCE,
      contentType: "markdown",
      onChange: (next) => changes.push(next),
    });
    const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
    await editorContract({
      host,
      engine: () => editor.engine,
      changes,
      settle,
      setMode: async (mode) => {
        editor.update({ mode });
        await settle();
      },
      setValue: async (value) => {
        editor.update({ value });
        await settle();
      },
      unmount: () => editor.destroy(),
    });
    expect(host.children.length).toBe(0);
  });

  it("draws the regions a host passes as DOM functions", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const tag = (name: string): HTMLElement => {
      const el = document.createElement("section");
      el.className = name;
      return el;
    };
    const editor = mountBlockEditor(host, {
      value: "---\nowner: Ada\n---\n\n# Title",
      contentType: "markdown",
      aside: () => tag("host-aside"),
      before: () => tag("host-before"),
      after: () => tag("host-after"),
      properties: ({ entries }) => {
        const el = tag("host-properties");
        el.textContent = entries.map((entry) => entry.key).join(",");
        return { el };
      },
    });
    const content = host.querySelector(".mar-block-editor-content") as HTMLElement;
    expect(host.querySelector(".mar-block-editor > .host-aside")).not.toBeNull();
    expect(content.firstElementChild?.className).toBe("host-before");
    expect(content.lastElementChild?.className).toBe("host-after");
    expect(host.querySelector(".host-properties")?.textContent).toBe("owner");
    editor.destroy();
  });

  it("draws a part a host registers as a DOM function", async () => {
    registerBlockPart({
      type: "icon",
      mount: (props) => {
        const el = document.createElement("i");
        el.className = "host-icon";
        el.textContent = String(props.icon);
        return { el };
      },
    });
    const host = document.body.appendChild(document.createElement("div"));
    const editor = mountBlockEditor(host, { value: "# Title", contentType: "markdown" });
    expect(host.querySelector(".mar-heading-toggle .host-icon")?.textContent).toBe("chevron-down");
    editor.destroy();
  });
});
