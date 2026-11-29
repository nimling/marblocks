<script lang="ts">
  import type { MarBlock } from "@/model/types";
  import type { MarPollData } from "@/types/marBlockEditor.types";
  import { readerContext } from "../reader";

  const { block }: { block: MarBlock } = $props();

  const ctx = readerContext();

  const pollId = $derived(String(block.options.pollId ?? ""));
  const question = $derived(String(block.options.question ?? ""));
  const options = $derived(
    Array.isArray(block.options.options) ? (block.options.options as string[]) : [],
  );

  let result = $state<MarPollData | null>(null);
  let voting = $state(false);

  const canVote = $derived(!!ctx.votePoll);

  $effect(() => {
    const id = pollId;
    const resolve = ctx.resolvePoll;
    if (!id || !resolve) return;
    let live = true;
    void resolve(id).then((next) => {
      if (live) result = next;
    });
    return () => {
      live = false;
    };
  });

  const displayQuestion = $derived(result?.question ?? question);
  const displayOptions = $derived(result?.options ?? options);
  const totalVotes = $derived((result?.votes ?? []).reduce((sum, v) => sum + v, 0));
  const hasVoted = $derived(result?.userVoteIndex != null);
  const closed = $derived(result?.status === "closed");
  const showResults = $derived(hasVoted || closed);

  const percent = (index: number): number => {
    const v = result?.votes?.[index] ?? 0;
    return totalVotes ? Math.round((v / totalVotes) * 100) : 0;
  };

  const onVote = async (index: number): Promise<void> => {
    const vote = ctx.votePoll;
    if (!vote || !pollId || voting || hasVoted || closed) return;
    voting = true;
    try {
      result = await vote(pollId, index);
    } finally {
      voting = false;
    }
  };
</script>

<div data-block-id={block.id} class="mar-be-poll" contenteditable="false">
  <div class="mar-be-poll-question">{displayQuestion}</div>
  <div class="mar-be-poll-options">
    {#each displayOptions as option, index (index)}
      <button
        type="button"
        class={["mar-be-poll-option", result?.userVoteIndex === index && "mar-be-poll-option-picked"]}
        disabled={!canVote || voting || hasVoted || closed}
        onclick={() => onVote(index)}
      >
        {#if showResults}
          <span class="mar-be-poll-option-fill" style:width="{percent(index)}%"></span>
        {/if}
        <span class="mar-be-poll-option-label">{option}</span>
        {#if showResults}
          <span class="mar-be-poll-option-pct">{percent(index)}%</span>
        {/if}
      </button>
    {/each}
  </div>
  {#if showResults}
    <div class="mar-be-poll-total">{totalVotes} votes</div>
  {/if}
</div>

<style>
  .mar-be-poll {
    margin: 0.5em 0;
    display: flex;
    flex-direction: column;
    gap: 0.5em;
  }

  .mar-be-poll-question {
    font-size: 0.9375em;
    font-weight: 600;
    color: var(--mar-text-color);
  }

  .mar-be-poll-options {
    display: flex;
    flex-direction: column;
    gap: 0.375em;
  }

  .mar-be-poll-option {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.5714em;
    border: none;
    background: none;
    color: var(--mar-text-color);
    font-family: inherit;
    font-size: 0.875em;
    text-align: left;
    padding: 0.5em 0.7143em;
    cursor: pointer;
    transition: color 0.15s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .mar-be-poll-option:hover:not(:disabled) {
    color: var(--mar-primary-color);
  }

  .mar-be-poll-option:disabled {
    cursor: default;
  }

  .mar-be-poll-option-picked {
    color: var(--mar-primary-color);
    font-weight: 600;
  }

  .mar-be-poll-option-fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--mar-highlight-background);
    transition: width 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .mar-be-poll-option-label {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  .mar-be-poll-option-pct {
    position: relative;
    flex-shrink: 0;
    color: var(--mar-surface-500);
    font-size: 0.8571em;
  }

  .mar-be-poll-total {
    font-size: 0.75em;
    color: var(--mar-surface-500);
  }
</style>
