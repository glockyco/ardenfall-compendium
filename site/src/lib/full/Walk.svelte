<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { labelsOf } from "#lib/map/numbers.ts";
  import type { GroundName } from "#lib/map/place.ts";
  import type { StillGround } from "#lib/map/still.ts";
  import { inOne, type Piece } from "./links.ts";
  import { toMap } from "./mapover.ts";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import type { WayPart } from "./questguides.server.ts";
  import QuestTrack from "./QuestTrack.svelte";
  import SpotMap from "./SpotMap.svelte";
  import { marksOf } from "./track.ts";

  interface Props {
    way: {
      steps: readonly WayPart[];
      ground: StillGround | undefined;
      problems: readonly { name: string; texts: readonly { pieces: Piece[] }[] }[];
    };
    names: GroundName[];
    title: string;
    above?: Snippet;
    below?: Snippet;
  }
  /** A walkthrough without endings: its steps beside the map with the same numbers. */
  const { way, names, title, above, below }: Props = $props();

  let map = $state<SpotMap>();
  let chosen = $state<string>();
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => (ready = true));
  const marks = $derived(marksOf(way.steps, [], undefined));
  const labels = $derived(new Set(marks.pins.flatMap(({ label }) => labelsOf(label))));
  const shown = $derived(marks.pins.find(({ label }) => labelsOf(label).includes(chosen!)));

  async function show(label: string) {
    chosen = label;
    await toMap();
    map?.go(label);
  }
  function toStep(label: string) {
    chosen = label;
    map?.go(label);
    const step = document.getElementById(`step-${label}`);
    step?.querySelector("button")?.focus({ preventScroll: true });
    step?.scrollIntoView({ block: "nearest" });
  }
</script>

{#snippet spotMap()}
  <SpotMap
    bind:this={map}
    bind:isLost
    href="/map"
    pins={marks.pins}
    dots={marks.dots}
    ways={marks.ways}
    {names}
    ground={way.ground}
    onPick={toStep}
  />
{/snippet}

<Page
  {above}
  {below}
  map={spotMap}
  label="Where the steps are"
  chosen={shown && { id: `step-${shown.label}`, name: `${shown.label}. ${shown.name}` }}
>
  <Part id="steps" {title}>
    <QuestTrack
      parts={way.steps}
      endings={[]}
      all={[]}
      ending={undefined}
      {chosen}
      shown={labels}
      onShow={ready && !isLost ? show : undefined}
    />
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
