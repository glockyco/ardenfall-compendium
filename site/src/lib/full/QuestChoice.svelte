<script lang="ts">
  import Doubt from "./Doubt.svelte";
  import type { Piece } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import Pieces from "./Pieces.svelte";
  import QuestStepText from "./QuestStepText.svelte";
  import Quote from "./Quote.svelte";
  import type { QuestOption, Reward } from "./quests.server.ts";
  import Rows from "./Rows.svelte";

  interface Props {
    options: readonly QuestOption[];
  }
  const { options }: Props = $props();
  const textOf = (pieces: readonly Piece[]) => pieces.map(({ text }) => text).join("");
  /** Several replies as one sentence. Only the last one keeps its full stop. */
  const inTurn = (replies: readonly string[]) =>
    replies
      .map((reply, at) => (at < replies.length - 1 ? reply.replace(/\."$/, '"') : reply))
      .join(", then ");
  /** Where an option is and what it needs, as far as that has a page. */
  const linkedNeeds = ({ deeds }: QuestOption) => [
    ...new Map(
      deeds
        .flatMap(({ needs }) => needs)
        .filter((pieces) => pieces.some(({ href }) => href))
        .map((pieces) => [textOf(pieces), pieces]),
    ).values(),
  ];
  /** Whoever dies first opens a reply, so the talk still follows. */
  const isBefore = ({ isTalk, deeds }: QuestOption) =>
    !isTalk && deeds.every(({ isKill, then }) => isKill && then.length > 0);
  const groups = $derived(
    [
      { title: "What you can say", own: options.filter(({ isTalk }) => isTalk) },
      { title: "What you can do first", own: options.filter(isBefore) },
      {
        title: options.some(({ isTalk }) => isTalk) ? "What you can do instead" : "What you can do",
        own: options.filter((option) => !option.isTalk && !isBefore(option)),
      },
    ].filter(({ own }) => own.length > 0),
  );
</script>

<!--
  All replies with one result stand in one row, so that a reader sees how many decisions there are.
  What comes of them stays closed until a reader asks for it.
-->
{#each groups as { title, own } (title)}
  <div class="title">{title}</div>
  <ul>
    {#each own as option, at (at)}
      <li>
        <details id={option.id}>
          <summary>
            <span>
              {#if option.counted}
                <span class="deed">{option.counted.title}</span>
              {:else}
                {#each option.deeds as { label, then, needs, unconfirmed } ([label, ...then].join())}
                  <span class="deed">
                    {label}
                    {#each needs as pieces, index (index)}
                      <small class:linked={pieces.some(({ href }) => href)}>{textOf(pieces)}</small>
                    {/each}
                    {#if unconfirmed}<small><Doubt text={unconfirmed} /></small>{/if}
                  </span>
                {/each}
              {/if}
              {#if option.note}<small>{option.note}</small>{/if}
              {#if option.ends}<small>Ends the quest</small>{/if}
            </span>
          </summary>
          <div>
            <!-- A link in what opens the fold would lead away by mistake. -->
            {#each linkedNeeds(option) as pieces, index (index)}<p><Pieces {pieces} /></p>{/each}
            {#if option.counted}
              <p>One way to this ending:</p>
              <ol>
                {#each option.counted.way as reply, index (index)}<li>{reply}</li>{/each}
              </ol>
              <p>{option.counted.rule}</p>
              {#if option.counted.replies.length > 0}
                <p>These replies count toward it:</p>
                <ul class="replies">
                  {#each option.counted.replies as { text, needs } (text)}
                    <li>
                      {text}
                      {#each needs as pieces, index (index)}<small>
                          <Pieces {pieces} />
                        </small>{/each}
                    </li>
                  {/each}
                </ul>
              {/if}
            {:else}
              {#each option.deeds as { label, isKill, before, then } ([label, ...then].join())}
                {#if option.deeds.length > 1 && before.length + then.length > 0}
                  <p>
                    {before.length > 0
                      ? `Before ${label} say ${inTurn(before)}`
                      : isKill
                        ? `After you ${label.charAt(0).toLowerCase()}${label.slice(1)}, say ${inTurn(then)}`
                        : `After ${label} say ${inTurn(then)}`}
                  </p>
                {:else}
                  {#if before.length > 0}<p>First say {inTurn(before)}</p>{/if}
                  {@render talk(then)}
                {/if}
              {/each}
            {/if}
            {#if option.answer}<Quote text={option.answer} isSmall />{/if}
            {#each option.outcome as line (line)}<p>{line}</p>{/each}
            {#each option.changes as pieces, index (index)}<p><Pieces {pieces} /></p>{/each}
            {#each option.journal as line (line)}<Quote text={line} isSmall />{/each}
            {#if option.steps.length > 0}
              <Rows wide>
                {#each option.steps as step, index (index)}
                  <ListRow
                    name={step.title}
                    lines={step.lines}
                    tags={step.isOptional ? [{ text: "Optional" }] : []}
                    heading="h4"
                  >
                    <QuestStepText {step} />
                  </ListRow>
                {/each}
              </Rows>
            {/if}
            {#each option.branches as { then, needs, rewards }, index (index)}
              <div>
                {@render talk(then)}
                {#each needs as pieces, number (number)}<p><Pieces {pieces} /></p>{/each}
                {@render gains(rewards)}
              </div>
            {/each}
            {@render gains(option.rewards)}
          </div>
        </details>
      </li>
    {/each}
  </ul>
{/each}

{#snippet talk(replies: readonly string[])}
  {#if replies.length === 1}<p>Then say {replies[0]}</p>
  {:else if replies.length > 1}
    <p>Then say, one after the other:</p>
    <ol>
      {#each replies as reply, index (index)}<li>{reply}</li>{/each}
    </ol>
  {/if}
{/snippet}

{#snippet gains(rewards: readonly Reward[])}
  {#if rewards.length > 0}
    <Rows>
      {#each rewards as { name, href, look } (name)}<ListRow {name} {href} {look} />{/each}
    </Rows>
  {/if}
{/snippet}

<style>
  .title {
    margin-top: var(--space-3);
    color: var(--ink);
    font-weight: 800;
  }
  ul {
    margin-top: var(--space-1);
  }
  /* What has a link stands in the open part, where a press on it is meant. */
  [open] .linked {
    display: none;
  }
  .replies {
    display: grid;
    gap: var(--space-1);
    margin: 0;
    padding-left: 1.25rem;
    list-style: disc;
  }
  ul:not(.replies) > li {
    border-top: 1px solid var(--line);
  }
  ul:not(.replies) > li:last-child {
    border-bottom: 1px solid var(--line);
  }
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    min-height: 2.75rem;
    padding: 0.3rem 0;
    color: var(--link);
    font-weight: 800;
    line-height: 1.25;
    list-style: none;
    cursor: pointer;
    transition: color var(--quick);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:hover {
    color: var(--beam);
  }
  /* The same arrow as every other fold. */
  summary::after {
    content: "";
    flex: none;
    width: 0.6rem;
    height: 0.6rem;
    margin-right: 0.3rem;
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  [open] > summary::after {
    rotate: 225deg;
    translate: 0 0.15rem;
  }
  ol {
    display: grid;
    gap: var(--space-1);
    padding-left: 1.25rem;
    list-style: decimal;
  }
  .deed {
    display: block;
    padding: 0.15rem 0;
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
  }
  details > div {
    display: grid;
    gap: var(--space-1);
    padding-bottom: var(--space-3);
  }
  @media (prefers-reduced-motion: no-preference) {
    summary::after {
      transition:
        rotate var(--calm) var(--ease),
        translate var(--calm) var(--ease);
    }
  }
</style>
