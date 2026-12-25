<script lang="ts">
  import type { Hours } from "./people.server.ts";
  import Show from "./Show.svelte";
  import { atPlace, lower } from "./words.ts";

  interface Props {
    /** Each part of the day with the id of its row on the map. */
    hours: readonly (Hours & { id: string })[];
    /** The id of the part that the map shows. */
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
    /** The heading names the one place of the whole day. */
    isOnePlace: boolean;
  }
  const { hours, chosen, onShow, isOnePlace }: Props = $props();
  const clock = (hour: number) => `${hour % 24}:00`;
</script>

<ol style:--start={(hours[0]!.from - 6) / 24}>
  {#each hours as { id, from, to, text, place, isNight, spots } (id)}
    <li {id} class:night={isNight} class:chosen={id === chosen} style:--hours={to - from}>
      <Show
        kind="people"
        name="{text}, {clock(from)}"
        isChosen={id === chosen}
        onShow={onShow && spots.length > 0 ? () => onShow(id) : undefined}
      />
      <span class="time">{clock(from)} to {clock(to)}</span>
      <span>
        <strong>{text}</strong>
        {#if place && !isOnePlace}
          {@const isSpot = !atPlace(place.name).startsWith("in ")}
          {isSpot ? "" : "in "}<a href={place.href}>{isSpot ? lower(place.name) : place.name}</a>
        {/if}
      </span>
    </li>
  {/each}
</ol>

<style>
  /* The light over the hours lies along the parts: morning, day, evening and night. */
  ol {
    position: relative;
    display: grid;
    gap: 2px;
    max-width: 44rem;
    padding-left: 0.75rem;
  }
  ol::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 0;
    width: 0.75rem;
    /* Two days from 6:00 on, moved to the hour at which this one begins. */
    background: 0 calc(var(--start) * 100%) / 100% 200%
      repeating-linear-gradient(
        var(--tone-step),
        var(--tone-door) 6%,
        var(--tone-door) 21%,
        var(--tone-blossom) 24%,
        var(--crimson) 27%,
        var(--ground-deep) 33%,
        var(--ground-deep) 47%,
        var(--tone-step) 50%
      );
  }
  /* A longer part is higher, so that the light fits the hours. */
  li {
    display: grid;
    grid-template-columns: 2.25rem 8rem minmax(0, 1fr);
    align-items: center;
    min-height: max(3.25rem, calc(var(--hours) * 0.36rem));
    padding: 0.4rem 0.4rem 0.5rem 0.9rem;
    background: var(--panel);
    line-height: 1.25;
  }
  .night {
    background: var(--ground-deep);
  }
  .chosen {
    background: var(--lit);
  }
  .time {
    color: var(--ink-soft);
  }
  @media (max-width: 30rem) {
    li {
      grid-template-columns: 2.25rem 6.75rem minmax(0, 1fr);
      padding-left: 0.7rem;
    }
  }
</style>
