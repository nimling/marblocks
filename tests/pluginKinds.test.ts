import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import allBlockPlugins from "@/plugins/all";

const src = path.resolve(__dirname, "..", "src");

const kinds = allBlockPlugins.flatMap((plugin) => Object.keys(plugin.blocks));

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });

const name = `["'](${kinds.join("|")})["']`;

/** A kind name used as a kind: compared with, switched on, made, or given as the kind of something. */
const asKind = new RegExp(`(?:kind\\s*[!=]==\\s*|case\\s+|makeBlock\\(\\s*|kind:\\s*|Kind\\s*[!=]==\\s*)${name}`, "g");

/** Where a kind name is also the name of something that is not a block kind: here the media kind a host is asked for, `MarMediaKind`. */
const MENTIONS = new Set(["interaction/blockOptions.ts:pdf"]);

describe("block kinds outside the plugins", () => {
  it("are named in no source file but the plugins, the standard blocks and what is not a kind", () => {
    const found: string[] = [];
    for (const file of files(src)) {
      const rel = path.relative(src, file).split(path.sep).join("/");
      if (rel.startsWith("plugins/") || /\.(test|stories)\.ts$/.test(rel) || rel.endsWith(".css")) continue;
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(asKind)) {
        const key = `${rel}:${match[1]}`;
        if (!MENTIONS.has(key)) found.push(key);
      }
    }
    expect([...new Set(found)].sort()).toEqual([]);
  });
});
