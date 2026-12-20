import { expect } from "vitest";
import { makeBlock } from "@/model/schema";
import { insertBlock } from "@/model/tree";
import { refOp, textOp } from "@/model/delta";
import { marDocumentFromMarkdown } from "@/serialize/markdown";
import type { MarDocument } from "@/model/types";

export const READER_SOURCE = "# Title\n\nHello **world**\n\n- [x] done\n\n::: tip Heads up\nInside\n:::";

export const readerDocument = (): MarDocument => {
  const mention = makeBlock("paragraph", {}, [
    textOp("See "),
    refOp("mention", { id: "emp-1", label: "Ada", icon: "at", type: "employee", href: "/people/emp-1" }),
  ]);
  return insertBlock(marDocumentFromMarkdown(READER_SOURCE), mention, null, 99);
};

export interface MountedReader {
  host: HTMLElement;
  opened: { id: string; type: string; href: string }[];
  setValue: (value: string) => Promise<void>;
  setShowFrontmatter: (show: boolean | undefined) => Promise<void>;
  settle: () => Promise<void>;
  unmount: () => void;
}

export const readerContract = async (mounted: MountedReader): Promise<void> => {
  const { host, opened, settle } = mounted;
  await settle();
  const until = async (ready: () => boolean): Promise<void> => {
    for (let i = 0; i < 100 && !ready(); i += 1) await settle();
  };
  await until(() => !!host.querySelector('.mar-callout'));

  expect(host.querySelector(".mar-block-reader"), "reader frame").not.toBeNull();
  expect(host.querySelector('[contenteditable="true"]'), "nothing to edit").toBeNull();
  expect(host.querySelector(".mar-block-handle-group"), "no block handle").toBeNull();
  expect(host.querySelector("h1.mar-be-text")?.textContent).toBe("Title");
  expect(host.querySelector("h1.mar-be-text")?.getAttribute("contenteditable")).toBe("false");
  expect(host.querySelector("p.mar-be-text")?.innerHTML).toContain("<strong>world</strong>");
  const check = host.querySelector<HTMLInputElement>("input.mar-task-check");
  expect(check?.checked).toBe(true);
  expect(check?.disabled).toBe(true);
  expect(host.querySelector('.mar-callout'), "callout").not.toBeNull();
  expect(host.querySelector(".mar-block-editor-content")?.getAttribute("style") ?? "").not.toContain("--mar-block-inset");

  host.querySelector<HTMLElement>('[data-type="mention"]')?.click();
  await settle();
  expect(opened).toEqual([{ id: "emp-1", type: "employee", href: "/people/emp-1" }]);

  host.querySelector<HTMLElement>(".mar-heading-toggle")?.click();
  await settle();
  expect(host.querySelector("p.mar-be-text"), "a folded heading hides what follows it").toBeNull();
  host.querySelector<HTMLElement>(".mar-heading-toggle")?.click();
  await settle();
  expect(host.querySelector("p.mar-be-text")?.textContent).toBe("Hello world");

  await mounted.setValue("## Replaced");
  expect(host.querySelector("h2.mar-be-text")?.textContent).toBe("Replaced");
  expect(host.querySelector("h1.mar-be-text")).toBeNull();

  await mounted.setValue("---\ntitle: Release notes\ntags:\n  - news\n  - docs\n---\n\n# Body");
  expect(host.querySelector(".mar-frontmatter"), "front matter is hidden by default").toBeNull();
  await mounted.setShowFrontmatter(true);
  const rows = [...host.querySelectorAll(".mar-frontmatter-row")].map(
    (row) => `${row.querySelector("dt")?.textContent?.trim()}=${row.querySelector("dd")?.textContent?.replace(/\s+/g, "")}`,
  );
  expect(rows).toEqual(["title=Releasenotes", "tags=newsdocs"]);

  mounted.unmount();
  await settle();
  expect(host.querySelector(".mar-block-reader")).toBeNull();
};
