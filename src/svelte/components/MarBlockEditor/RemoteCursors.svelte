<script lang="ts">
  import type { RemotePeer } from "@/collab/awareness";

  const { peers, host }: { peers: RemotePeer[]; host?: HTMLElement | null } = $props();

  interface CursorBox {
    clientId: number;
    name: string;
    color: string;
    top: number;
    left: number;
    height: number;
  }

  let boxes = $state.raw<CursorBox[]>([]);

  $effect(() => {
    const current = peers;
    const container = host ?? document.body;
    let raf = 0;
    const measure = (): void => {
      const containerRect = container.getBoundingClientRect();
      const next: CursorBox[] = [];
      for (const peer of current) {
        if (!peer.selection) continue;
        const el = container.querySelector<HTMLElement>(`[data-block-id="${peer.selection.blockId}"]`);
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
      boxes = next;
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
  });
</script>

<div class="mar-remote-cursors" aria-hidden="true">
  {#each boxes as box (box.clientId)}
    <div
      class="mar-remote-cursor"
      style:top={`${box.top}px`}
      style:left={`${box.left}px`}
      style:height={`${box.height}px`}
      style:border-color={box.color}
    >
      <span class="mar-remote-cursor-label" style:background={box.color}>{box.name}</span>
    </div>
  {/each}
</div>
