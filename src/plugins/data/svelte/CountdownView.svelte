<script lang="ts">
  import type { BlockViewKit } from "@/svelte/components/MarBlockReader/kit";
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";
  import type { MarCountdownLabels } from "@/types/marBlockEditor.types";

  const { block, children, kit }: { block: MarBlock; children?: Snippet; kit: BlockViewKit } = $props();
  const ctx = $derived(kit.ctx);

  const defaultLabels: MarCountdownLabels = {
    days: "Days",
    hours: "Hours",
    minutes: "Minutes",
    seconds: "Seconds",
  };

  const labels = $derived(ctx.countdownLabels ?? defaultLabels);
  const mode = $derived(String(block.options.mode ?? "stacked"));
  const background = $derived(String(block.options.background ?? "none"));
  const backgroundColor = $derived(background === "none" ? undefined : `var(--mar-${background})`);
  const dark = $derived.by(() => {
    const step = Number(background.split("-")[1]);
    return Number.isFinite(step) && step >= 500;
  });
  const backgroundImage = $derived(String(block.options.backgroundImage ?? ""));

  const target = $derived.by(() => {
    const raw = block.options.target;
    if (!raw) return null;
    const date = new Date(String(raw));
    return Number.isNaN(date.getTime()) ? null : date;
  });

  let now = $state(Date.now());

  $effect(() => {
    const tick = window.setInterval(() => {
      now = Date.now();
    }, 1000);
    return () => window.clearInterval(tick);
  });

  const remaining = $derived(target ? Math.max(0, target.getTime() - now) : 0);

  const pad = (value: number): string => String(value).padStart(2, "0");

  const units = $derived.by(() => {
    const total = Math.floor(remaining / 1000);
    return [
      { key: "days", value: pad(Math.floor(total / 86400)), label: labels.days },
      { key: "hours", value: pad(Math.floor(total / 3600) % 24), label: labels.hours },
      { key: "minutes", value: pad(Math.floor(total / 60) % 60), label: labels.minutes },
      { key: "seconds", value: pad(total % 60), label: labels.seconds },
    ];
  });
</script>

<div
  data-block-id={block.id}
  class={[
    "mar-be-countdown",
    `mar-be-countdown-${mode}`,
    backgroundImage && "mar-be-countdown-image",
    dark && "mar-be-countdown-dark",
  ]}
  style:background-color={backgroundColor}
  style:background-image={backgroundImage ? `url(${backgroundImage})` : undefined}
>
  <div class="mar-be-countdown-title" data-node-view-content="">{@render children?.()}</div>
  <div class="mar-be-countdown-units" contenteditable="false">
    {#each units as unit (unit.key)}
      <div class="mar-be-countdown-unit">
        <span class="mar-be-countdown-value">{unit.value}</span>
        <span class="mar-be-countdown-label">{unit.label}</span>
      </div>
    {/each}
  </div>
</div>
