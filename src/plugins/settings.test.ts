import { describe, expect, it } from "vitest";
import { blockSettings, kindsWithSetting, registerBlockPlugin, type MarBlockPlugin } from "./index";
import { makeBlock } from "../model/schema";
import { blockHook, readsAsLink } from "../render/nodeProps";

describe("block settings declared by plugins", () => {
  it("gives every block the settings its plugin carries for all its blocks, then its own", () => {
    const names = (kind: string): string[] => blockSettings(kind).map((setting) => setting.name);
    expect(names("paragraph")).toEqual(expect.arrayContaining(["class", "variables", "fontFamily", "edit", "align", "width"]));
    expect(names("callout")).toEqual(["class", "variables", "variant", "icon"]);
    expect(names("video")).toContain("readonlyDisplay");
    expect(names("poll")).not.toContain("readonlyDisplay");
    expect(blockSettings("nothing")).toEqual([]);
  });

  it("starts a block from the defaults its kind declares, as the stored documents had them", () => {
    expect(makeBlock("callout").options).toEqual({ variant: "info", icon: "info" });
    expect(makeBlock("poll").options).toEqual({ pollId: "", question: "", options: [] });
    expect(makeBlock("video").options).toEqual({ src: "", name: null, align: "center", fit: true, height: null, autoplay: false });
  });

  it("finds the kinds that read as a link by what their plugin declares", () => {
    expect(kindsWithSetting("readonlyDisplay").sort()).toEqual(
      ["audio", "bookmark", "embed", "file", "linkPreview", "pageBlock", "pdf", "video"],
    );
    expect(readsAsLink("video")).toBe(true);
    expect(readsAsLink("paragraph")).toBe(false);
  });

  it("reads the class and the variables of a block from the settings, wherever the plugin keeps them", () => {
    const plugin: MarBlockPlugin = {
      name: "settings-probe",
      shared: [
        { name: "css", type: "text", role: "class", store: "options", group: "styling" },
        { name: "vars", type: "json", role: "variables", store: "attr", group: "styling" },
      ],
      blocks: { probe: { category: "data", contentShape: "delta", settings: [{ name: "tone", type: "text", default: "teal" }] } },
    };
    registerBlockPlugin(plugin);
    const block = { ...makeBlock("probe", { css: " host-note " }), attr: { vars: { "--tone": "teal", loose: "x" } } };
    expect(block.options).toEqual({ tone: "teal", css: " host-note " });
    expect(blockHook(block)).toEqual({ class: "host-note", style: "--tone:teal" });
    const standard = { ...makeBlock("paragraph"), attr: { class: "a b", variables: { "--x": "1" } } };
    expect(blockHook(standard)).toEqual({ class: "a b", style: "--x:1" });
  });
});
