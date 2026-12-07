import { createElement, useEffect, useState, type ReactNode } from "react";
import type { RemotePeer } from "@/collab/awareness";

interface CursorBox {
  clientId: number;
  name: string;
  color: string;
  top: number;
  left: number;
  height: number;
}

export const RemoteCursors = ({
  peers,
  host,
}: {
  peers: RemotePeer[];
  host?: HTMLElement | null;
}): ReactNode => {
  const [boxes, setBoxes] = useState<CursorBox[]>([]);
  const peersKey = peers.map((p) => `${p.clientId}:${p.selection?.blockId ?? ""}`).join("|");

  useEffect(() => {
    let raf = 0;
    const measure = (): void => {
      const container = host ?? document.body;
      const containerRect = container.getBoundingClientRect();
      const next: CursorBox[] = [];
      for (const peer of peers) {
        if (!peer.selection) continue;
        const el = container.querySelector<HTMLElement>(
          `[data-block-id="${peer.selection.blockId}"]`,
        );
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        next.push({
          clientId: peer.clientId,
          name: peer.user.name,
          color: peer.user.color,
          top: rect.top - containerRect.top,
          left: rect.left - containerRect.left,
          height: rect.height,
        });
      }
      setBoxes(next);
    };
    const schedule = (): void => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
    };
  }, [peersKey, host]);

  return createElement(
    "div",
    { className: "mar-remote-cursors", "aria-hidden": "true" },
    boxes.map((box) =>
      createElement(
        "div",
        {
          key: box.clientId,
          className: "mar-remote-cursor",
          style: {
            top: `${box.top}px`,
            left: `${box.left}px`,
            height: `${box.height}px`,
            borderColor: box.color,
          },
        },
        createElement(
          "span",
          { className: "mar-remote-cursor-label", style: { background: box.color } },
          box.name,
        ),
      ),
    ),
  );
};
