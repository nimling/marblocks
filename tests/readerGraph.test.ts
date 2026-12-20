import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import allBlockPlugins from "@/plugins/all";

const root = path.resolve(__dirname, "..");
const src = path.join(root, "src");

const ENTRIES: Record<string, string> = {
  "@nimling/marblocks/reader": "src/reader/index.ts",
  "@nimling/marblocks/svelte/reader": "src/svelte/reader.ts",
  "@nimling/marblocks/react/reader": "src/react/reader.ts",
  "@nimling/marblocks/element/reader": "src/element/reader.ts",
};

const EDITOR_DIRS = ["interaction", "commands", "ops", "selection", "collab", "core"];
const EDITOR_FILES = new Set([
  "engine/BlockEngine.ts",
  "engine/history.ts",
  "engine/editor.ts",
  "render/renderNode.ts",
  "render/editText.ts",
  "render/BlockTree.ts",
  "render/MarBlockEditText.ts",
  "render/InlineRenderer.ts",
  "render/RemoteCursors.vue",
  "react/render/BlockTree.ts",
  "react/render/RemoteCursors.ts",
  "element/mount.ts",
  "element/render.ts",
  "index.ts",
  "svelte/index.ts",
  "react/index.ts",
  "element/index.ts",
  "styles/editor.css",
]);

const FORMAT_FILES = ["markdown", "yaml", "htmlParse", "htmlSerialize", "emailSerialize"].map((name) => `formats/${name}.ts`);

const isFormatImplementation = (file: string): boolean => {
  const rel = path.relative(src, file).split(path.sep).join("/");
  return FORMAT_FILES.includes(rel) || rel.startsWith("formats/plugins/");
};

const isEditorModule = (file: string): boolean => {
  const rel = path.relative(src, file).split(path.sep).join("/");
  return EDITOR_FILES.has(rel) || EDITOR_DIRS.includes(rel.split("/")[0] ?? "") || rel.includes("MarBlockEditor");
};

const scriptOf = (file: string, text: string): string => {
  if (!file.endsWith(".vue") && !file.endsWith(".svelte")) return text;
  return Array.from(text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g), (m) => m[1]).join("\n");
};

const specifiers = (code: string): string[] => {
  const out: string[] = [];
  const clean = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const m of clean.matchAll(/(?:^|[\n;])\s*(import|export)\s+(type\s+)?([^"';]*?)\s*from\s*["']([^"']+)["']/g)) {
    if (!m[2]) out.push(m[4] as string);
  }
  for (const m of clean.matchAll(/(?:^|[\n;])\s*import\s*["']([^"']+)["']/g)) out.push(m[1] as string);
  for (const m of clean.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) out.push(m[1] as string);
  return out;
};

const resolve = (from: string, spec: string): string | null => {
  const base = spec.startsWith("@/") ? path.join(src, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  for (const candidate of [base, `${base}.ts`, `${base}.vue`, `${base}.svelte`, path.join(base, "index.ts")]) {
    if (existsSync(candidate) && !candidate.endsWith(path.sep) && /\.[a-z]+$/.test(candidate) && !existsSync(`${candidate}/`)) return candidate;
  }
  throw new Error(`${path.relative(root, from)} imports ${spec}, which does not resolve`);
};

const walk = (entry: string): Map<string, string> => {
  const seen = new Map<string, string>();
  const visit = (file: string, via: string): void => {
    if (seen.has(file)) return;
    seen.set(file, via);
    if (file.endsWith(".css")) return;
    for (const spec of specifiers(scriptOf(file, readFileSync(file, "utf8")))) {
      const next = resolve(file, spec);
      if (next) visit(next, path.relative(root, file));
    }
  };
  visit(path.join(root, entry), "entry");
  return seen;
};

/** The plugin modules a reader may reach: the registry, the types and the standard blocks. Every other block kind is a plugin loaded by the host. */
const CORE_PLUGIN_FILES = new Set(["plugins/index.ts", "plugins/types.ts", "plugins/standard.ts", "plugins/attrs.ts"]);

const relOf = (file: string): string => path.relative(src, file).split(path.sep).join("/");

const kindNames = allBlockPlugins.flatMap((plugin) => Object.keys(plugin.blocks));

/** A kind name used as a kind: compared with, switched on, made, or given as the kind of something. */
const asKind = new RegExp(`(?:kind\\s*[!=]==\\s*|case\\s+|makeBlock\\(\\s*|kind:\\s*|Kind\\s*[!=]==\\s*)["'](${kindNames.join("|")})["']`, "g");

describe("the reader entries", () => {
  for (const [name, entry] of Object.entries(ENTRIES)) {
    it(`${name} reaches no block plugin, which a host loads`, () => {
      const found = [...walk(entry).keys()].map(relOf).filter((rel) => rel.startsWith("plugins/") && !CORE_PLUGIN_FILES.has(rel));
      expect(found).toEqual([]);
    });
  }

  for (const [name, entry] of Object.entries(ENTRIES)) {
    it(`${name} names no block kind a plugin adds`, () => {
      const found: string[] = [];
      for (const file of walk(entry).keys()) {
        if (file.endsWith(".css")) continue;
        for (const match of readFileSync(file, "utf8").matchAll(asKind)) found.push(`${relOf(file)}:${match[1]}`);
      }
      expect([...new Set(found)]).toEqual([]);
    });
  }

  for (const [name, entry] of Object.entries(ENTRIES)) {
    it(`${name} reaches no editor module`, () => {
      const graph = walk(entry);
      const found = [...graph].filter(([file]) => isEditorModule(file)).map(([file, via]) => `${path.relative(root, file)} (from ${via})`);
      expect(found).toEqual([]);
      expect(graph.size).toBeGreaterThan(10);
    });
  }

  for (const [name, entry] of Object.entries(ENTRIES)) {
    it(`${name} reaches no format implementation, which a host registers`, () => {
      const found = [...walk(entry).keys()].filter(isFormatImplementation).map((file) => path.relative(root, file));
      expect(found).toEqual([]);
    });
  }

  it("carries no editor rule in the reader stylesheet", () => {
    const css = readFileSync(path.join(src, "styles/reader.css"), "utf8");
    const editorRules = [/\.mar-block-handle/, /\.mar-block-drag/, /\.mar-block-selected/, /\.mar-remote-cursor/, /\.mar-overlay-(slashMenu|blockMenu)/, /\.mar-table-(col|row)-edge/, /\.mar-be-source/, /\[data-placeholder\]/];
    expect(editorRules.filter((rule) => rule.test(css)).map(String)).toEqual([]);
  });
});
