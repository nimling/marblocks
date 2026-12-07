# marblocks

`@nimling/marblocks` is the block editor and reader published by Nimtech. It has six entries: `.` for Vue, `./svelte`, `./react`, `./element` for plain DOM, `./core` for the model, the ops and the serializers, and `./collab` for the Yjs binding. The four drawing entries are thin renderers over shared framework free code: the engine and its signals, the block drawing as data, the editable text, the document view, and keyboard, clipboard, handle and drag. One shared scenario under `tests/` runs against every drawing entry, and three `.nimon.md` files under `tests/` are the browser tests.

## Commands

1. `just install`: install the tools and the dependencies.
2. `just dev`: nimpress dev, the site from `.nimpress/` and the three component harnesses.
3. `just build`: the six vite modes, lib, core, svelte, react, element and collab.
4. `just test`: vitest, one file per entry over the shared scenario.
5. `just lint`: nimpress lint.
6. `just docs-build`: build the docs site.
7. `just deploy`: sbump patch, tag and push. The tag publishes.

The browser tests run with `nimon tests run` against the harness that `just dev` serves.

## Conventions

1. The entries and their sources: `.` is `src/components` with `src/render`, `./svelte` is `src/svelte`, `./react` is `src/react`, `./element` is `src/element`, `./core` is `src/core`, `./collab` is `src/collab`.
2. Shared code lives in `src/engine`, `src/render` and `src/interaction`. An entry never carries logic another entry needs.
3. The pages for people and the component workshop, with its pages, stories and schemas, live in `.nimpress/`.
4. No hyphens in prose unless the word requires one.

## Rules

1. `.claude/rules/entries.md`: read on every session. The entries move together.
