import { expect } from "vitest";
import type { BlockEngine } from "@/engine/BlockEngine";
import { makeBlock } from "@/model/schema";
import { insertBlock } from "@/model/tree";
import { textOp } from "@/model/delta";
import { getBlockOptions } from "@/interaction/blockOptions";

export const SOURCE = "# Title\n\nHello **world**\n\n- [x] done\n\n::: tip Heads up\nInside\n:::";

export const HOST = {
  readonlyDisplay: "block" as const,
  resolveWeather: async () => ({ temperature: 7, unit: "°C", summary: "Clear" }),
  resolvePoll: async () => ({ question: "Lunch?", options: ["Soup", "Bread"], votes: [3, 1], userVoteIndex: 0, status: "open" }),
  guards: [{ id: "elders", label: "Elders" }],
  requestGuard: async () => ({ id: "elders", label: "Elders" }),
};

export interface MountedEditor {
  host: HTMLElement;
  engine: () => BlockEngine;
  changes: string[];
  setMode: (mode: "edit" | "read") => Promise<void>;
  setValue: (value: string) => Promise<void>;
  settle: () => Promise<void>;
  unmount: () => void;
}

export const editorContract = async (mounted: MountedEditor): Promise<void> => {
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

  const guarded = makeBlock("paragraph", { guard: "elders" }, [textOp("Hidden")]);
  engine().dispatch((doc) => ({ doc: insertBlock(doc, guarded, null, doc.root.length) }));
  await settle();
  expect(host.querySelector('.mar-be-guarded > .mar-be-guard[data-guard="elders"]')?.getAttribute("title")).toBe("Elders");
  const hide = (id: string) => getBlockOptions(engine(), [id]).find((option) => option.title === "Hide behind");
  expect(hide(guarded.id)?.description).toBe("Elders");
  expect(hide(guarded.id)?.choices?.map((choice) => choice.title)).toEqual(["Not hidden", "Elders", "New guard"]);
  hide(guarded.id)?.choices?.find((choice) => choice.title === "Not hidden")?.run();
  await settle();
  expect(host.querySelector(".mar-be-guard"), "guard cleared").toBeNull();
  expect(engine().doc.value.blocks[guarded.id]?.options.guard).toBeUndefined();
  hide(guarded.id)?.choices?.find((choice) => choice.title === "New guard")?.run();
  await until(() => !!host.querySelector(".mar-be-guard"));
  expect(engine().doc.value.blocks[guarded.id]?.options.guard).toBe("elders");
  const task = Object.values(engine().doc.value.blocks).find((block) => block.kind === "taskItem");
  hide(task?.id ?? "")?.choices?.find((choice) => choice.title === "Elders")?.run();
  await settle();
  expect(host.querySelector("li.mar-be-guarded > .mar-be-guard")?.getAttribute("title")).toBe("Elders");

  paragraph.innerHTML = "Typed text";
  paragraph.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
  expect(engine().getMarkdown()).toContain("Typed text");
  expect(changes.at(-1)).toContain("Typed text");
  expect((host.querySelector("p.mar-be-text") as HTMLElement).textContent).toBe("Typed text");

  host.querySelector<HTMLInputElement>("input.mar-task-check")?.click();
  await settle();
  expect(engine().getMarkdown()).toContain("- [ ] done");

  engine().undo();
  await settle();
  expect(engine().getMarkdown()).toContain("- [x] done");

  await mounted.setMode("read");
  expect(host.querySelector(".mar-block-reader"), "reader").not.toBeNull();
  expect(inset(), "the reader brings no inset").toBe("");
  expect(host.querySelector("h1.mar-be-text")?.getAttribute("contenteditable")).toBe("false");
  expect(host.querySelector('.mar-be-guarded > .mar-be-guard[title="Elders"]'), "guarded paragraph in read mode").not.toBeNull();
  expect(host.querySelector("li.mar-be-guarded > .mar-be-guard"), "guarded item in read mode").not.toBeNull();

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
  expect(engine().getMarkdown()).toContain("let a = 2");
  expect(host.querySelector("textarea.mar-be-source")).toBe(source);
  engine().undo();
  await until(() => host.querySelector<HTMLTextAreaElement>("textarea.mar-be-source")?.value === "let a = 1");
  expect(host.querySelector<HTMLTextAreaElement>("textarea.mar-be-source")?.value).toBe("let a = 1");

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
