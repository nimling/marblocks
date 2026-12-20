import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { createMountedEngine } from "../engine/editor";
import { makeBlock } from "../model/schema";
import { insertBlock } from "../model/tree";
import { textOp } from "../model/delta";
import { createYBinding } from "./yBinding";

const connect = (a: Y.Doc, b: Y.Doc): void => {
  a.on("update", (update: Uint8Array, origin: unknown) => {
    if (origin !== b) Y.applyUpdate(b, update, a);
  });
  b.on("update", (update: Uint8Array, origin: unknown) => {
    if (origin !== a) Y.applyUpdate(a, update, b);
  });
};

describe("the collab entry on a mounted engine", () => {
  it("attaches through the collab option and syncs two engines over Yjs", () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    connect(docA, docB);
    const a = createMountedEngine({
      content: "# Shared",
      contentType: "markdown",
      collab: (engine) => createYBinding(engine, { ydoc: docA }),
    });
    const b = createMountedEngine({
      contentType: "markdown",
      collab: (engine) => createYBinding(engine, { ydoc: docB }),
    });
    expect(a.binding).not.toBeNull();
    expect(b.engine.getContent("markdown")).toContain("# Shared");

    const added = makeBlock("paragraph", {}, [textOp("From A")]);
    a.engine.dispatch((doc) => ({ doc: insertBlock(doc, added, null, doc.root.length) }));
    expect(b.engine.getContent("markdown")).toContain("From A");

    b.engine.undo();
    expect(b.engine.getContent("markdown")).toContain("From A");
    a.engine.undo();
    expect(a.engine.getContent("markdown")).not.toContain("From A");
    expect(b.engine.getContent("markdown")).not.toContain("From A");

    a.destroy();
    b.destroy();
  });

  it("mounts without a binding when no collab option is given", () => {
    const mounted = createMountedEngine({ content: "plain", contentType: "markdown" });
    expect(mounted.binding).toBeNull();
    mounted.destroy();
  });
});
