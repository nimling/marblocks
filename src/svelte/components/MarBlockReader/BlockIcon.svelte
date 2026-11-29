<script lang="ts">
  import type { IconType } from "@/types/icon.types";
  import { resolveBlockPart } from "./views";

  const { icon, class: className }: { icon: IconType; class?: string } = $props();

  const Part = resolveBlockPart("icon")?.component;
</script>

{#if Part}
  <Part {icon} class={className} />
{:else}
  <span class={["mar-be-icon", className]} data-icon={icon} aria-hidden="true"></span>
{/if}
