<script lang="ts">
  import type { Snippet } from "svelte";
  import type { GroundName } from "#lib/map/place.ts";
  import type { Sign } from "#lib/map/spots.ts";
  import type { StillGround } from "#lib/map/still.ts";
  import { inOne, type Piece } from "./links.ts";
  import { tieMap } from "./maptie.svelte.ts";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import type { WayPart } from "./questguides.server.ts";
  import type { InsideMap } from "./rows.ts";
  import QuestTrack from "./QuestTrack.svelte";
  import SpotMap from "./SpotMap.svelte";
  import { idOfLabel, marksOf } from "./track.ts";

  interface Props {
    way: {
      steps: readonly WayPart[];
      ground: StillGround | undefined;
      signs: readonly Sign[];
      insides: readonly InsideMap[];
      problems: readonly { name: string; texts: readonly { pieces: Piece[] }[] }[];
    };
    names: GroundName[];
    title: string;
    above?: Snippet;
    below?: Snippet;
  }
  /** A walkthrough without endings: its steps beside the map with the same numbers. */
  const { way, names, title, above, below }: Props = $props();

  const marks = $derived(marksOf(way.steps, [], undefined));
  tieMap({
    rows: () =>
      marks.pins.map(({ label, name }) => ({ id: idOfLabel(label), name: `${label}. ${name}` })),
  });
</script>

{#snippet spotMap()}
  <SpotMap
    href="/map"
    pins={marks.pins}
    dots={marks.dots}
    ways={marks.ways}
    signs={way.signs}
    insides={way.insides}
    isShared={way.insides.length > 0}
    {names}
    ground={way.ground}
  />
{/snippet}

<Page {above} {below} map={spotMap} label="Where the steps are">
  <Part id="steps" {title}>
    <QuestTrack parts={way.steps} endings={[]} all={[]} ending={undefined} />
  </Part>
  {#if way.problems.length > 0}
    <Part id="problems" title="Problems">
      {#each way.problems as { name, texts } (name)}
        <More title={name}>
          <p><Pieces pieces={inOne(texts.map(({ pieces }) => pieces))} /></p>
        </More>
      {/each}
    </Part>
  {/if}
</Page>
