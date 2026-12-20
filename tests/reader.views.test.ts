// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createApp, defineComponent, h, nextTick } from "vue";
import { marDocumentFromMarkdown } from "@/formats/markdown";
import { MarBlockReader, NodeViewContent, NodeViewWrapper, registerBlockView } from "@/reader";

const Callout = defineComponent({
  name: "TestCallout",
  setup: () => () => h(NodeViewWrapper, { class: "test-view" }, () => h(NodeViewContent, { class: "test-view-content" })),
});

describe("a Vue view registered on the reader entry", () => {
  it("draws its block and its children with NodeViewWrapper and NodeViewContent", async () => {
    registerBlockView({ type: "callout", component: Callout });
    const host = document.body.appendChild(document.createElement("div"));
    const doc = marDocumentFromMarkdown("::: tip Heads up\nInside the view\n:::");
    const app = createApp({ render: () => h(MarBlockReader, { modelValue: doc as never }) });
    app.mount(host);
    for (let i = 0; i < 20 && !host.querySelector(".test-view"); i += 1) {
      await nextTick();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const wrapper = host.querySelector("[data-node-view-wrapper].test-view");
    expect(wrapper, "the view's wrapper").not.toBeNull();
    const content = wrapper?.querySelector("[data-node-view-content]");
    expect(content, "the children slot").not.toBeNull();
    expect(content?.textContent).toContain("Inside the view");
    app.unmount();
  });
});
