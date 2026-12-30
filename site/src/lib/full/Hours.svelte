<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import { mapTie } from "./maptie.svelte.ts";
  import type { Hour } from "./rows.ts";

  interface Props {
    /** The parts of the day, from the morning on. */
    hours: readonly Hour[];
    chosen: string | undefined;
    /** Without it, the line only shows the day, such as on a page without scripts. */
    onShow: ((id: string) => void) | undefined;
  }
  /** The day as a line below a map: each part is as long as its hours and shows its place on the map. */
  const { hours, chosen, onShow }: Props = $props();
  const tie = mapTie();
  const clock = (hour: number) => `${hour % 24}:00`;
  /** Whoever speaks to their computer says the hour that they see, also when the time begins with "Midnight". */
  const timeOf = ({ value, from }: Hour) =>
    value.startsWith(clock(from)) ? value : `${clock(from)}, ${value}`;
</script>

{#snippet part({ kind, from }: Hour)}
  <KindIcon id={kind} />
  <span class="from">{clock(from)}</span>
{/snippet}

<div
  role="group"
  aria-label="Hours of the day"
  style:grid-template-columns={hours
    .map(({ from, to }) => `minmax(2.75rem, ${to - from}fr)`)
    .join(" ")}
  style:--start={(hours[0]!.from - 6) / 24}
>
  {#each hours as hour (hour.id)}
    {@const { id, name, spots, from } = hour}
    {#if onShow && spots.length > 0}
      <button
        type="button"
        class:night={from >= 24}
        class:pointed={tie?.isPointed([id])}
        {@attach tie?.on([id])}
        aria-pressed={id === chosen}
        aria-label="{timeOf(hour)}: {name}. Show on the map"
        title={name}
        onclick={() => onShow(id)}
      >
        {@render part(hour)}
      </button>
    {:else}<span class="part" class:night={from >= 24} title={name}>{@render part(hour)}</span>{/if}
  {/each}
</div>

<style>
  div {
    position: relative;
    display: grid;
    gap: 2px;
    padding-top: var(--space-2);
  }
  /* The light over the hours: morning, day, evening and night. */
  div::before {
    content: "";
    position: absolute;
    inset: 0 0 auto;
    height: 0.5rem;
    background: calc(var(--start) * 100%) 0 / 200% 100%
      repeating-linear-gradient(
        90deg,
        var(--tone-step),
        var(--tone-door) 6%,
        var(--tone-door) 21%,
        var(--tone-blossom) 24%,
        var(--crimson) 27%,
        #3b3560 33%,
        #3b3560 47%,
        var(--tone-step) 50%
      );
  }
  button,
  .part {
    display: grid;
    justify-items: start;
    gap: 0.125rem;
    min-height: 3.5rem;
    padding: var(--space-2) 0 var(--space-0) var(--space-2);
    border: 0;
    background: var(--panel);
    color: var(--ink-soft);
    font: inherit;
    font-size: var(--text-small);
    line-height: 1.2;
    text-align: left;
  }
  .night {
    background: var(--ground-deep);
  }
  button {
    cursor: pointer;
  }
  button:is(:hover, .pointed) {
    background: var(--panel-raised);
    color: var(--ink);
  }
  button[aria-pressed="true"] {
    background: var(--lit);
    color: var(--beam);
    font-weight: 800;
  }
  button:focus-visible {
    outline-offset: -3px;
  }
</style>
