<script lang="ts">
  import type { IconType } from "@/types/icon.types";
  import { resolveBlockPart } from "./views";

  const { icon, class: className, ...rest }: { icon: IconType; class?: string; [attr: string]: unknown } = $props();

  const Part = resolveBlockPart("icon")?.component;
</script>

{#if Part}
  <Part {icon} class={className} {...rest} />
{:else}
  <span class={["mar-be-icon", className]} data-icon={icon} aria-hidden="true" {...rest}></span>
{/if}
