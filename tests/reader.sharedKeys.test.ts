// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createApp, defineComponent, h, nextTick } from "vue";
import { marDocumentFromMarkdown } from "@/formats/markdown";
import { MarBlockEditor, registerBlockView as registerOnEditor } from "@/index";
import {
  MarBlockReader,
  NodeViewContent,
  NodeViewWrapper,
  registerBlockView as registerOnReader,
  useMarInputAnswers,
} from "@/reader";

const View = defineComponent({
  name: "SharedKeyView",
  setup() {
    const answers = useMarInputAnswers();
    return () =>
      h(NodeViewWrapper, { class: "shared-view", "data-answers": answers ? "yes" : "no" }, () =>
        h(NodeViewContent, { class: "shared-content" }),
      );
  },
});

const settle = async (host: HTMLElement): Promise<void> => {
  for (let i = 0; i < 20 && !host.querySelector(".shared-view"); i += 1) {
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

const draw = async (root: ReturnType<typeof h>["type"], props: Record<string, unknown>) => {
  const host = document.body.appendChild(document.createElement("div"));
  const app = createApp({
    provide: { [Symbol.for("marblocks.inputAnswers") as unknown as string]: { values: {}, set: () => undefined } },
    render: () => h(root as never, props),
  });
  app.mount(host);
  await settle(host);
  return { host, app };
};

describe("one view imported from the reader entry", () => {
  const doc = marDocumentFromMarkdown("::: tip Heads up\nInside the view\n:::");

  it("draws children and reads answers when registered on the reader entry", async () => {
    registerOnReader({ type: "callout", component: View });
    const { host, app } = await draw(MarBlockReader, { modelValue: doc as never });
    const wrapper = host.querySelector(".shared-view");
    expect(wrapper?.getAttribute("data-answers")).toBe("yes");
    expect(wrapper?.querySelector(".shared-content")?.textContent).toContain("Inside the view");
    app.unmount();
  });

  it("draws children and reads answers when registered on the editor entry", async () => {
    registerOnEditor({ type: "callout", component: View });
    const { host, app } = await draw(MarBlockEditor, { modelValue: doc as never });
    const wrapper = host.querySelector(".shared-view");
    expect(wrapper?.getAttribute("data-answers")).toBe("yes");
    expect(wrapper?.querySelector(".shared-content")?.textContent).toContain("Inside the view");
    app.unmount();
  });
});
