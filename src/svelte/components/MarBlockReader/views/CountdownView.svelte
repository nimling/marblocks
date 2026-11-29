<script lang="ts">
  import type { Snippet } from "svelte";
  import type { MarBlock } from "@/model/types";
  import type { MarCountdownLabels } from "@/types/marBlockEditor.types";
  import { readerContext } from "../reader";

  const { block, children }: { block: MarBlock; children?: Snippet } = $props();

  const ctx = readerContext();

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

<style>
  .mar-be-countdown {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0.5em 0;
    padding: 2em 1em;
    color: var(--mar-text-color);
    text-align: center;
    background-size: cover;
    background-position: center;
  }

  .mar-be-countdown-stacked {
    flex-direction: column;
    gap: 1.25em;
  }

  .mar-be-countdown-inline {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 2em;
  }

  .mar-be-countdown-dark {
    color: var(--mar-overlay-color);
  }

  .mar-be-countdown-image {
    background-color: var(--mar-overlay-backdrop);
    background-blend-mode: darken;
    color: var(--mar-overlay-color);
    text-shadow: var(--mar-overlay-text-shadow);
  }

  .mar-be-countdown-title {
    font-size: 2em;
    font-weight: 700;
    line-height: 1.2;
  }

  .mar-be-countdown-stacked .mar-be-countdown-title {
    width: 100%;
  }

  .mar-be-countdown-title :global(p) {
    margin: 0;
  }

  .mar-be-countdown-units {
    display: flex;
    align-items: flex-start;
    gap: 2.5em;
  }

  .mar-be-countdown-unit {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.375em;
  }

  .mar-be-countdown-value {
    font-size: 2.25em;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  .mar-be-countdown-label {
    font-size: 0.6875em;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--mar-surface-500);
  }

  .mar-be-countdown-inline .mar-be-countdown-units {
    gap: 1.5em;
  }

  .mar-be-countdown-dark .mar-be-countdown-label,
  .mar-be-countdown-image .mar-be-countdown-label {
    color: var(--mar-overlay-muted-color);
  }
</style>
