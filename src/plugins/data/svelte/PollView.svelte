<script lang="ts">
  import type { BlockViewKit } from "@/svelte/components/MarBlockReader/kit";
  import type { MarBlock } from "@/model/types";
  import type { MarPollData } from "@/types/marBlockEditor.types";

  const { block, kit }: { block: MarBlock; kit: BlockViewKit } = $props();
  const ctx = $derived(kit.ctx);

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
