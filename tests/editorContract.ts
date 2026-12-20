import { expect } from "vitest";
import type { BlockEngine } from "@/engine/BlockEngine";
import { makeBlock } from "@/model/schema";
import { childIds, insertBlock } from "@/model/tree";
import { textOp } from "@/model/delta";
import { getBlockOptions } from "@/interaction/blockOptions";
import { loadBlockPlugins } from "@/plugins";
import type { MarDocument } from "@/model/types";
import type { MarBlockGuard } from "@/types/marBlockEditor.types";

export const SOURCE = "# Title\n\nHello **world**\n\n- [x] done\n\n::: tip Heads up\nInside\n:::";

const hidden = new Map<string, { guard: MarBlockGuard; content: MarDocument }>();

export const HOST = {
  readonlyDisplay: "block" as const,
  resolveWeather: async () => ({ temperature: 7, unit: "°C", summary: "Clear" }),
  resolvePoll: async () => ({ question: "Lunch?", options: ["Soup", "Bread"], votes: [3, 1], userVoteIndex: 0, status: "open" }),
  guards: [{ id: "elders", label: "Elders" }, { id: "council", label: "Council" }],
  requestGuard: async (_current: MarBlockGuard | null) => ({ id: "elders", label: "Elders" }),
  createGuarded: async (id: string, guard: MarBlockGuard, content: MarDocument) => {
    hidden.set(id, { guard, content });
    return true;
  },
  deleteGuarded: async (id: string) => {
    const held = hidden.get(id);
    hidden.delete(id);
    return held?.content ?? null;
  },
  resolveGuarded: async (id: string) => hidden.get(id) ?? null,
  updateGuarded: async (id: string, patch: { guard: MarBlockGuard; content: MarDocument }) => {
    hidden.set(id, patch);
  },
};

export interface MountedEditor {
  host: HTMLElement;
  engine: () => BlockEngine;
  changes: string[];
  setMode: (mode: "edit" | "read") => Promise<void>;
  setValue: (value: string) => Promise<void>;
  setShowFrontmatter: (show: boolean | undefined) => Promise<void>;
  settle: () => Promise<void>;
  unmount: () => void;
}

export const editorContract = async (mounted: MountedEditor): Promise<void> => {
  await loadBlockPlugins([() => import("@/plugins/layout")]);
  const { host, engine, changes, settle } = mounted;
  await settle();

  const until = async (ready: () => boolean): Promise<void> => {
    for (let i = 0; i < 100 && !ready(); i += 1) await settle();
  };

  const surface = host.querySelector(".mar-block-surface");
  const inset = (): string =>
    host.querySelector<HTMLElement>(".mar-block-editor-content")?.style.getPropertyValue("--mar-block-inset") ?? "";
  expect(inset(), "the editor brings no inset").toBe("");
  expect(surface, "surface").not.toBeNull();
  const heading = host.querySelector("h1.mar-be-text");
  expect(heading?.textContent).toBe("Title");
  expect(heading?.getAttribute("contenteditable")).toBe("true");
  const paragraph = host.querySelector("p.mar-be-text") as HTMLElement;
  expect(paragraph.innerHTML).toContain("<strong>world</strong>");
  expect(host.querySelector<HTMLInputElement>("input.mar-task-check")?.checked).toBe(true);
  expect(host.querySelector('[data-type="callout"]'), "callout").not.toBeNull();

  const added = makeBlock("paragraph", {}, [textOp("Added")]);
  engine().dispatch((doc) => ({ doc: insertBlock(doc, added, null, doc.root.length) }));
  await settle();
  expect(host.querySelector(`[data-block-id="${added.id}"]`)?.textContent).toBe("Added");
  expect(changes.at(-1)).toContain("Added");

  const secret = makeBlock("paragraph", {}, [textOp("Hidden")]);
  engine().dispatch((doc) => ({ doc: insertBlock(doc, secret, null, doc.root.length) }));
  await settle();
  const hide = (id: string) => getBlockOptions(engine(), [id]).find((option) => option.title === "Hide behind");
  expect(hide(secret.id)?.description).toBe("Not hidden");
  expect(hide(secret.id)?.choices?.map((choice) => choice.title)).toEqual(["Not hidden", "Elders", "Council", "New guard"]);
  hide(secret.id)?.choices?.find((choice) => choice.title === "Elders")?.run();
  await until(() => !!host.querySelector(".mar-be-guarded[data-guard]"));
  const guardedId = (): string => engine().doc.value.root.find((id) => engine().doc.value.blocks[id]?.kind === "guarded") ?? "";
  expect(engine().doc.value.blocks[secret.id], "hidden blocks leave the document").toBeUndefined();
  expect(JSON.stringify(engine().doc.value)).not.toContain("Hidden");
  expect(host.querySelector(".mar-be-guarded .mar-be-guarded-body")?.textContent).toContain("Hidden");
  expect(host.querySelector(".mar-be-guarded[data-guard]")?.getAttribute("title")).toBe("Elders");
  expect(engine().doc.value.blocks[guardedId()]?.edit, "a guarded block is content locked").toBe("lockContent");
  hide(guardedId())?.choices?.find((choice) => choice.title === "Council")?.run();
  await until(() => host.querySelector(".mar-be-guarded[data-guard]")?.getAttribute("title") === "Council");
  expect(hidden.get(guardedId())?.guard.id, "another guard moves the guarded block").toBe("council");
  hide(guardedId())?.choices?.find((choice) => choice.title === "Elders")?.run();
  await until(() => host.querySelector(".mar-be-guarded[data-guard]")?.getAttribute("title") === "Elders");
  engine().undo();
  await settle();
  expect(JSON.stringify(engine().doc.value), "undo keeps the hidden text out").not.toContain("Hidden");
  expect(guardedId(), "undo keeps the guarded block").not.toBe("");
  expect(hide(guardedId())?.description).toBe("Elders");
  hide(guardedId())?.choices?.find((choice) => choice.title === "Not hidden")?.run();
  await until(() => !host.querySelector(".mar-be-guarded[data-guard]"));
  expect(guardedId(), "the guarded block is gone once shown").toBe("");
  expect(host.querySelector(`[data-block-id="${secret.id}"]`)?.textContent).toBe("Hidden");
  hide(secret.id)?.choices?.find((choice) => choice.title === "New guard")?.run();
  await until(() => !!host.querySelector(".mar-be-guarded[data-guard]"));
  const stranger = makeBlock("guarded");
  engine().dispatch((doc) => ({ doc: insertBlock(doc, stranger, null, doc.root.length) }));
  await settle();
  expect(host.querySelector(`[data-block-id="${stranger.id}"]`)?.hasAttribute("hidden"), "an unanswered guarded block draws nothing").toBe(true);
  const spare = makeBlock("guarded");
  hidden.set(spare.id, { guard: { id: "elders", label: "Elders" }, content: { ...engine().doc.value, root: [], blocks: {} } });
  engine().dispatch((doc) => ({ doc: insertBlock(doc, spare, null, doc.root.length) }));
  await settle();
  getBlockOptions(engine(), [spare.id]).find((option) => option.title === "Delete")?.run?.();
  await until(() => !engine().doc.value.blocks[spare.id]);
  expect(hidden.has(spare.id), "deleting a guarded block lets the host drop what it hid").toBe(false);
  const keyed = makeBlock("guarded");
  hidden.set(keyed.id, { guard: { id: "elders", label: "Elders" }, content: { ...engine().doc.value, root: [], blocks: {} } });
  engine().dispatch((doc) => ({ doc: insertBlock(doc, keyed, null, doc.root.length), selection: { kind: "blocks", ids: [keyed.id] } }));
  await settle();
  host.querySelector(".mar-block-surface")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true, cancelable: true }));
  await until(() => !engine().doc.value.blocks[keyed.id]);
  expect(engine().doc.value.blocks[keyed.id], "the delete key drops a selected guarded block").toBeUndefined();
  expect(hidden.has(keyed.id), "the delete key lets the host drop what it hid").toBe(false);
  const item = makeBlock("listItem", {}, []);
  const itemText = makeBlock("paragraph", {}, [textOp("Kept item")]);
  const list = makeBlock("bulletList", {}, []);
  engine().dispatch((doc) => {
    let next = insertBlock(doc, list, null, doc.root.length);
    next = insertBlock(next, item, list.id, 0);
    return { doc: insertBlock(next, itemText, item.id, 0) };
  });
  await settle();
  hide(item.id)?.choices?.find((choice) => choice.title === "Elders")?.run();
  await until(() => !engine().doc.value.blocks[item.id]);
  const listGuarded = childIds(engine().doc.value.blocks[list.id]!)[0] ?? "";
  expect(engine().doc.value.blocks[listGuarded]?.kind, "a list item hides in its place in the list").toBe("guarded");
  await until(() => !!host.querySelector(`[data-block-id="${listGuarded}"][data-guard]`));
  expect(host.querySelector(`[data-block-id="${listGuarded}"] li`)?.textContent).toContain("Kept item");

  paragraph.innerHTML = "Typed text";
  paragraph.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
  expect(engine().getContent("markdown")).toContain("Typed text");
  expect(changes.at(-1)).toContain("Typed text");
  expect((host.querySelector("p.mar-be-text") as HTMLElement).textContent).toBe("Typed text");

  host.querySelector<HTMLInputElement>("input.mar-task-check")?.click();
  await settle();
  expect(engine().getContent("markdown")).toContain("- [ ] done");

  engine().undo();
  await settle();
  expect(engine().getContent("markdown")).toContain("- [x] done");

  await mounted.setMode("read");
  expect(host.querySelector(".mar-block-reader"), "reader").not.toBeNull();
  expect(inset(), "the reader brings no inset").toBe("");
  expect(host.querySelector("h1.mar-be-text")?.getAttribute("contenteditable")).toBe("false");
  await until(() => !!host.querySelector(".mar-be-guarded[data-guard]"));
  expect(host.querySelector('.mar-be-guarded[data-guard][title="Elders"]'), "guarded block in read mode").not.toBeNull();
  expect(host.querySelector(".mar-be-guarded .mar-be-guarded-body")?.textContent).toContain("Hidden");
  expect(host.querySelector(`[data-block-id="${stranger.id}"]`)?.textContent ?? "", "an unanswered guarded block in read mode").toBe("");

  await mounted.setMode("edit");
  expect(host.querySelector("h1.mar-be-text")?.getAttribute("contenteditable")).toBe("true");

  await mounted.setValue("## Replaced");
  expect(host.querySelector("h2.mar-be-text")?.textContent).toBe("Replaced");
  expect(host.querySelector("h1.mar-be-text")).toBeNull();

  await mounted.setValue("| A | B |\n| --- | --- |\n| one | two |");
  const cell = host.querySelector("td.mar-table-cell") as HTMLElement;
  cell.click();
  await settle();
  const selection = engine().selection.value;
  expect(selection?.kind === "text" ? selection.head : null).toEqual({
    blockId: cell.querySelector("p")?.getAttribute("data-block-id"),
    offset: 3,
  });

  await mounted.setValue("```js\nlet a = 1\n```");
  const source = host.querySelector("textarea.mar-be-source") as HTMLTextAreaElement;
  expect(source.value).toBe("let a = 1");
  source.value = "let a = 2";
  source.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
  expect(engine().getContent("markdown")).toContain("let a = 2");
  expect(host.querySelector("textarea.mar-be-source")).toBe(source);
  engine().undo();
  await until(() => host.querySelector<HTMLTextAreaElement>("textarea.mar-be-source")?.value === "let a = 1");
  expect(host.querySelector<HTMLTextAreaElement>("textarea.mar-be-source")?.value).toBe("let a = 1");

  await mounted.setValue("---\ntitle: Release notes\ntags:\n  - news\n  - docs\n---\n\n# Body");
  expect(host.querySelector(".mar-frontmatter"), "front matter is hidden by default").toBeNull();
  await mounted.setShowFrontmatter(true);
  const rows = (): string[] =>
    [...host.querySelectorAll(".mar-frontmatter-row")].map(
      (row) => `${row.querySelector("dt")?.textContent?.trim()}=${row.querySelector("dd")?.textContent?.replace(/\s+/g, "")}`,
    );
  expect(rows(), "front matter is drawn when shown").toEqual(["title=Releasenotes", "tags=newsdocs"]);
  expect([...host.querySelectorAll(".mar-frontmatter-item")].map((item) => item.textContent)).toEqual(["news", "docs"]);
  expect(host.querySelector(".mar-frontmatter")?.closest(".mar-block-editor-content"), "inside the document column").not.toBeNull();
  await mounted.setMode("read");
  expect(rows(), "front matter is drawn in read mode").toEqual(["title=Releasenotes", "tags=newsdocs"]);
  await mounted.setShowFrontmatter(false);
  expect(host.querySelector(".mar-frontmatter"), "front matter is hidden again").toBeNull();
  engine().setContent({
    ...engine().doc.value,
    options: { render: { frontmatter: true }, css: { class: "host-doc", variables: { "--host-accent": "red", color: "blue" } } },
  });
  await settle();
  expect(host.querySelector(".mar-frontmatter"), "a prop that says hide wins over the document options").toBeNull();
  await mounted.setShowFrontmatter(undefined);
  expect(rows(), "the document options show the front matter when the prop is not set").toEqual(["title=Releasenotes", "tags=newsdocs"]);
  const column = host.querySelector<HTMLElement>(".mar-block-editor-content");
  expect(column?.classList.contains("host-doc"), "the css class of the document options").toBe(true);
  expect(column?.style.getPropertyValue("--host-accent"), "a css variable of the document options").toBe("red");
  expect(column?.style.getPropertyValue("color"), "only custom properties are taken").toBe("");
  await mounted.setMode("edit");

  await mounted.setValue(":::::verticalSplit\n:::splitPane\nLeft\n:::\n::::splitPane\n:::horizontalSplit\n:::splitPane\nTop\n:::\n:::splitPane\nBottom\n:::\n:::\n::::\n:::::");
  const outer = host.querySelector('[data-type="vertical-split"]');
  expect(outer, "a vertical split is drawn").not.toBeNull();
  expect(outer?.querySelectorAll(':scope > [data-type="split-pane"]').length, "a pane on each side").toBe(2);
  expect(outer?.querySelector('[data-type="split-pane"] [data-type="horizontal-split"]'), "a split nested in a pane").not.toBeNull();
  await mounted.setMode("read");
  expect(host.querySelector('[data-type="vertical-split"] [data-type="horizontal-split"] [data-type="split-pane"]'), "read mode draws the splits").not.toBeNull();
  await mounted.setMode("edit");

  await mounted.setValue("Styled paragraph\n\n:::verticalSplit\n:::splitPane\nSide\n:::\n:::");
  const styledDoc = engine().doc.value;
  const styledIds = Object.values(styledDoc.blocks).filter((block) => block.kind === "paragraph" || block.kind === "verticalSplit");
  engine().setContent({
    ...styledDoc,
    blocks: Object.fromEntries(
      Object.entries(styledDoc.blocks).map(([id, block]) => [
        id,
        styledIds.includes(block) ? { ...block, attr: { class: "host-block  host-wide", variables: { "--host-tone": "teal", color: "red" } } } : block,
      ]),
    ),
  });
  await settle();
  for (const block of styledIds) {
    const drawn = host.querySelector<HTMLElement>(`[data-block-id="${block.id}"]`);
    expect(drawn?.classList.contains("host-block"), `a block class on a ${block.kind}`).toBe(true);
    expect(drawn?.classList.contains("host-wide"), `a second block class on a ${block.kind}`).toBe(true);
    expect(drawn?.style.getPropertyValue("--host-tone"), `a block variable on a ${block.kind}`).toBe("teal");
    expect(drawn?.style.getPropertyValue("color"), `only custom properties are taken on a ${block.kind}`).toBe("");
  }

  const weather = makeBlock("weather", { label: "Oslo" });
  const poll = makeBlock("poll", { pollId: "p1", question: "Lunch?", options: ["Soup", "Bread"] });
  const video = makeBlock("video", { src: "https://example.com/clip.mp4" });
  const countdown = makeBlock("countdown", { target: new Date(Date.now() + 3600000).toISOString() });
  engine().dispatch((doc) => {
    let next = doc;
    for (const block of [weather, poll, video, countdown]) next = insertBlock(next, block, null, next.root.length);
    return { doc: next };
  });
  await until(() => !!host.querySelector(".mar-be-poll-option-pct") && !!host.querySelector(`[data-block-id="${weather.id}"]`)?.textContent?.includes("°"));
  expect(host.querySelector(`[data-block-id="${weather.id}"]`)?.textContent).toContain("7°C · Clear");
  expect(host.querySelector(".mar-be-poll-option-pct")?.textContent).toBe("75%");
  expect(host.querySelector(".mar-be-poll-option-picked")?.textContent).toContain("Soup");

  const units = (): string => host.querySelector(".mar-be-countdown-units")?.textContent ?? "";
  const before = units();
  expect(before).not.toBe("");
  await new Promise((resolve) => setTimeout(resolve, 2100));
  await until(() => units() !== before);
  expect(units()).not.toBe(before);

  await mounted.setMode("read");
  await until(
    () =>
      !!host.querySelector(".mar-be-poll") &&
      !!host.querySelector(".mar-be-countdown") &&
      !!host.querySelector(`[data-block-id="${weather.id}"]`)?.textContent?.includes("°"),
  );
  expect(host.querySelector(".mar-be-poll"), "poll in read mode").not.toBeNull();
  expect(host.querySelector(".mar-be-countdown"), "countdown in read mode").not.toBeNull();
  expect(host.querySelector(`[data-block-id="${video.id}"] video`), "video in read mode").not.toBeNull();
  expect(host.querySelector(".mar-be-readonly")).toBeNull();
  expect(host.querySelector(`[data-block-id="${weather.id}"]`)?.textContent).toContain("7°C · Clear");
  await mounted.setMode("edit");

  mounted.unmount();
};
