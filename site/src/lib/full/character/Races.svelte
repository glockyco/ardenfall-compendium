<script lang="ts">
  import ListRow from "../ListRow.svelte";
  import type { Piece } from "../links.ts";
  import type { Look } from "../photos.ts";
  import { iconUrl } from "../pictures.ts";
  import Rows from "../Rows.svelte";
  import Rewards from "./Rewards.svelte";
  import type { RaceView } from "./creation.server.ts";
  import { statAt } from "./learned.svelte.ts";
  import Pick from "./Pick.svelte";

  interface Props {
    races: readonly RaceView[];
    /** What the points of a race bring in a skill. */
    gains: (id: string, points: number) => Piece[][];
    chosen: string | null;
    onPick: (race: RaceView) => void;
  }
  /** The races side by side, each with its skills and what they bring at the start. */
  const { races, gains, chosen, onPick }: Props = $props();
  const lookOf = (id: string): Look => {
    const { icon } = statAt(id);
    return icon ? iconUrl(icon) : "";
  };
</script>

<ul class="races">
  {#each races as race (race.address)}
    <li id={race.address} class:chosen={race.address === chosen}>
      <div class="head">
        <h3>{race.name}</h3>
        <Pick name={race.name} isPicked={race.address === chosen} onPick={() => onPick(race)} />
      </div>
      <div class="figures">
        {#each race.figures as { src, srcset } (src)}
          <span class="sun">
            <img {src} {srcset} sizes="(max-width: 40rem) 42vw, 12rem" alt="" />
          </span>
        {/each}
      </div>
      <Rows>
        {#each race.skills as { stat, points } (stat)}
          <ListRow
            name={statAt(stat).name}
            href="/character/{statAt(stat).address}"
            look={lookOf(stat)}
            value="+{points}"
            lines={gains(stat, points)}
          />
        {/each}
      </Rows>
      {#if race.rewards.length > 0}
        <div class="rewards"><Rewards rewards={race.rewards} /></div>
      {/if}
    </li>
  {/each}
</ul>

<style>
  .races {
    /* The rows of a race stand in its column. */
    --columns: 1;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
    gap: var(--space-5);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .races > li {
    position: relative;
    isolation: isolate;
  }
  .chosen::before {
    content: "";
    position: absolute;
    inset: -0.75rem;
    z-index: -1;
    background: var(--panel);
    clip-path: var(--chipped);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-height: 2.75rem;
  }
  h3 {
    margin: 0;
  }
  .figures {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    max-width: 16rem;
    margin-bottom: var(--space-2);
  }
  /* They end at the chest, so the picture ends in the round of the sun, as with people in a list. */
  .sun {
    --sun: var(--sun-person);
    position: relative;
    /* As high as the figures, so that the head reaches over the sun. */
    aspect-ratio: 1 / 1.34;
    overflow: hidden;
    border-radius: 0 0 999px 999px;
  }
  .sun::before {
    bottom: 0;
    left: 50%;
    width: 100%;
    translate: -50% 0;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    filter: drop-shadow(0 0.5rem 0.6rem color-mix(in srgb, var(--ground-deep) 55%, transparent));
  }
  .rewards {
    margin-top: var(--space-2);
  }
</style>
