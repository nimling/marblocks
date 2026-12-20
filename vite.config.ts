/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import dts from "vite-plugin-dts";
import path from "node:path";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, URL } from "node:url";
import { emitDts } from "svelte2tsx";

const dirname =
  typeof __dirname !== "undefined"
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url)),
};

export default defineConfig(({ mode }) => {
  if (mode === "svelte-library") {
    const outDir = path.resolve(dirname, "dist/svelte");
    return {
      plugins: [
        svelte(),
        {
          name: "svelte-dts",
          async closeBundle() {
            await emitDts({
              libRoot: path.resolve(dirname, "src/svelte"),
              svelteShimsPath: createRequire(import.meta.url).resolve("svelte2tsx/svelte-shims-v4.d.ts"),
              declarationDir: outDir,
              tsconfig: path.resolve(dirname, "tsconfig.app.json"),
            });
            const distRoot = path.resolve(dirname, "dist");
            const files = readdirSync(outDir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".d.ts"));
            for (const file of files) {
              const abs = path.join(outDir, file);
              const text = readFileSync(abs, "utf8").replace(/^import\s+["'][^"']+\.css["'];?\r?\n/gm, "").replace(/(["'])@\/([^"']+)\1/g, (_, quote: string, target: string) => {
                const resolved = path.join(distRoot, target);
                if (!existsSync(`${resolved}.d.ts`) && !existsSync(path.join(resolved, "index.d.ts"))) {
                  throw new Error(`svelte-dts: ${file} imports @/${target}, which has no declaration under dist, build the library first`);
                }
                const rel = path.relative(path.dirname(abs), resolved).split(path.sep).join("/");
                return `${quote}${rel.startsWith(".") ? rel : `./${rel}`}${quote}`;
              });
              writeFileSync(abs, text);
            }
          },
        },
      ],
      build: {
        outDir,
        emptyOutDir: true,
        lib: {
          entry: path.resolve(dirname, "src/svelte/index.ts"),
          formats: ["es"],
          fileName: () => "marblocks-svelte.es.js",
          cssFileName: "style",
        },
        rollupOptions: {
          external: (id) =>
            ["svelte", "yjs", "y-protocols", "js-yaml"].some((name) => id === name || id.startsWith(`${name}/`)),
        },
        cssCodeSplit: false,
      },
      resolve: { alias },
    };
  }

  if (mode === "react-library") {
    return {
      build: {
        outDir: path.resolve(dirname, "dist/react"),
        emptyOutDir: false,
        lib: {
          entry: path.resolve(dirname, "src/react/index.ts"),
          formats: ["es"],
          fileName: () => "marblocks-react.es.js",
          cssFileName: "style",
        },
        rollupOptions: {
          external: (id: string) =>
            ["react", "react-dom", "yjs", "y-protocols", "js-yaml"].some(
              (name) => id === name || id.startsWith(`${name}/`),
            ),
        },
        cssCodeSplit: false,
      },
      resolve: { alias },
    };
  }

  if (mode === "element-library") {
    return {
      build: {
        outDir: path.resolve(dirname, "dist/element"),
        emptyOutDir: false,
        lib: {
          entry: path.resolve(dirname, "src/element/index.ts"),
          formats: ["es"],
          fileName: () => "marblocks-element.es.js",
          cssFileName: "style",
        },
        cssCodeSplit: false,
      },
      resolve: { alias },
    };
  }

  const readerModes: Record<string, { entry: string; outDir: string; file: string; externals: string[]; plugins?: unknown[] }> = {
    "reader-library": { entry: "src/reader/index.ts", outDir: "dist/reader", file: "marblocks-reader.es.js", externals: ["vue", "js-yaml"] },
    "svelte-reader-library": { entry: "src/svelte/reader.ts", outDir: "dist/reader/svelte", file: "marblocks-svelte-reader.es.js", externals: ["svelte", "js-yaml"] },
    "react-reader-library": { entry: "src/react/reader.ts", outDir: "dist/reader/react", file: "marblocks-react-reader.es.js", externals: ["react", "react-dom", "js-yaml"] },
    "element-reader-library": { entry: "src/element/reader.ts", outDir: "dist/reader/element", file: "marblocks-element-reader.es.js", externals: ["js-yaml"] },
  };
  const reader = readerModes[mode];
  if (reader) {
    return {
      plugins: [mode === "reader-library" ? vue() : mode === "svelte-reader-library" ? svelte() : null],
      build: {
        outDir: path.resolve(dirname, reader.outDir),
        emptyOutDir: false,
        lib: {
          entry: path.resolve(dirname, reader.entry),
          formats: ["es"],
          fileName: () => reader.file,
          cssFileName: "style",
        },
        rollupOptions: {
          external: (id: string) => reader.externals.some((name) => id === name || id.startsWith(`${name}/`)),
        },
        cssCodeSplit: false,
      },
      resolve: { alias },
    };
  }

  if (mode.startsWith("format-")) {
    const name = mode.slice("format-".length);
    return {
      build: {
        outDir: path.resolve(dirname, "dist/formats"),
        emptyOutDir: false,
        lib: {
          entry: path.resolve(dirname, `src/formats/plugins/${name}.ts`),
          formats: ["es"],
          fileName: () => `${name}.es.js`,
        },
        rollupOptions: { external: (id: string) => id === "js-yaml" },
      },
      resolve: { alias },
    };
  }

  if (mode === "collab-library") {
    return {
      build: {
        outDir: path.resolve(dirname, "dist/collab"),
        emptyOutDir: false,
        lib: {
          entry: path.resolve(dirname, "src/collab/index.ts"),
          formats: ["es"],
          fileName: () => "marblocks-collab.es.js",
        },
        rollupOptions: {
          external: (id: string) =>
            ["yjs", "y-protocols"].some((name) => id === name || id.startsWith(`${name}/`)),
        },
      },
      resolve: { alias },
    };
  }

  if (mode.startsWith("plugin-svelte-")) {
    const name = mode.slice("plugin-svelte-".length);
    return {
      plugins: [svelte()],
      build: {
        outDir: path.resolve(dirname, "dist/plugins/svelte"),
        emptyOutDir: false,
        lib: {
          entry: path.resolve(dirname, `src/plugins/${name}/svelteViews.ts`),
          formats: ["es"],
          fileName: () => `${name}.es.js`,
        },
        rollupOptions: {
          external: (id: string) => id === "svelte" || id.startsWith("svelte/"),
        },
      },
      resolve: { alias },
    };
  }

  if (mode.startsWith("plugin-")) {
    const name = mode.slice("plugin-".length);
    return {
      build: {
        outDir: path.resolve(dirname, "dist/plugins"),
        emptyOutDir: false,
        lib: {
          entry: path.resolve(dirname, `src/plugins/${name}.ts`),
          formats: ["es"],
          fileName: () => `${name}.es.js`,
        },
      },
      resolve: { alias },
    };
  }

  if (mode === "core-library") {
    return {
      build: {
        outDir: path.resolve(dirname, "dist/core"),
        emptyOutDir: false,
        lib: {
          entry: path.resolve(dirname, "src/core/index.ts"),
          formats: ["es"],
          fileName: () => "marblocks-core.es.js",
        },
        rollupOptions: {
          external: (id: string) => id === "js-yaml",
        },
      },
      resolve: { alias },
    };
  }

  const isLibrary = mode === "library";

  return {
    plugins: [
      vue(),
      ...(process.env.VITEST ? [svelte()] : []),
      ...(isLibrary
        ? [
            dts({
              root: path.resolve(dirname),
              outDir: path.resolve(dirname, "dist"),
              tsconfigPath: path.resolve(dirname, "tsconfig.app.json"),
              exclude: [
                "src/svelte/**",
                "src/**/*.stories.ts",
                "src/**/*.test.ts",
                "vite.config.ts",
              ],
            }),
          ]
        : []),
    ],
    ...(isLibrary && {
      build: {
        lib: {
          entry: path.resolve(dirname, "src/index.ts"),
          name: "Marblocks",
          fileName: (format: string) => `marblocks.${format}.js`,
          cssFileName: "style",
        },
        commonjsOptions: {
          esmExternals: ["vue"],
        },
        rollupOptions: {
          external: (id: string) => {
            if (id.includes(".css") || id.includes("/dist/")) return false;
            if (id === "vue") return true;
            const prefixed = ["yjs", "y-protocols", "js-yaml"];
            for (const prefix of prefixed) {
              if (id === prefix || id.startsWith(prefix + "/")) return true;
            }
            return false;
          },
          output: {
            interop: "auto" as const,
            globals: {
              vue: "Vue",
              yjs: "Y",
              "js-yaml": "jsyaml",
            },
          },
        },
        cssCodeSplit: false,
      },
    }),
    resolve: { alias, ...(process.env.VITEST ? { conditions: ["browser"] } : {}) },
    test: { setupFiles: [path.resolve(dirname, "tests/setup.ts")] },
  };
});
