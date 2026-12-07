# The entries move together

The Vue, Svelte, React and element entries are thin renderers over one shared engine, so a feature exists in all four or in none.

1. A change to a prop, an event, a region, a block's drawing or a behaviour in one of the four drawing entries is made in all four in the same change, and in the shared test scenario when it is behaviour.

2. Logic goes in the shared code first: `src/engine`, `src/render` and `src/interaction`. An entry holds only what its framework needs to mount and re render. Logic found in one entry that the others need is moved down, never copied.

3. A new entry passes the shared test scenario before it is exported.

4. A change is done when `just test`, `just build` and `just lint` pass and, for behaviour a browser must show, `nimon tests run` on the `.nimon.md` tests under `tests/` passes.

5. The pages under `.nimpress/` name every entry the change touches.

6. No Norwegian names in code or in what is stored. A localized name is an alias in a host's editor, never a block kind, an option or a syntax.

7. A document format is built on GFM first, then the nimpress containers, then the marblocks fences. A host's own dialect is not added to the reader.
