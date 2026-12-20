import { stylingSettings, type MarBlockPlugin } from "./types";
import { emailLayout } from "./layout/email";

const FLOW = true;

export const layoutPlugin: MarBlockPlugin = {
  name: "layout",
  shared: stylingSettings,
  blocks: {
    verticalSplit: { category: "layout", contentShape: "slot", childKinds: ["splitPane"], scaffold: ["splitPane", "splitPane"], flow: FLOW },
    horizontalSplit: { category: "layout", contentShape: "slot", childKinds: ["splitPane"], scaffold: ["splitPane", "splitPane"], flow: FLOW },
    splitPane: { category: "layout", contentShape: "slot", childKinds: "*" },
  },
  html: [
    { type: "verticalSplit", tag: "div", dataType: "vertical-split", attrs: [] },
    { type: "horizontalSplit", tag: "div", dataType: "horizontal-split", attrs: [] },
    { type: "splitPane", tag: "div", dataType: "split-pane", attrs: [] },
  ],
  email: emailLayout,
  fenced: ["verticalSplit", "horizontalSplit", "splitPane"],
  slash: [
    { title: "Vertical split", kind: "verticalSplit", icon: "sidebar", description: "Two sides next to each other", keywords: ["split", "columns", "side"] },
    { title: "Horizontal split", kind: "horizontalSplit", icon: "sidebar", description: "Two sides above each other", keywords: ["split", "rows", "stack"] },
  ],
};

export default layoutPlugin;
