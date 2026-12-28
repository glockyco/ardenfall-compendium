<script lang="ts">
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Chips from "#lib/full/Chips.svelte";
  import { holdHeadings } from "#lib/full/held.svelte.ts";
  import { toMap } from "#lib/full/mapover.ts";
  import Medals from "#lib/full/Medals.svelte";
  import Opening from "#lib/full/Opening.svelte";
  import Overview from "#lib/full/Overview.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Pieces from "#lib/full/Pieces.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Show from "#lib/full/Show.svelte";
  import SpotMap from "#lib/full/SpotMap.svelte";
  import Title from "#lib/full/Title.svelte";
  import { intro, title } from "#lib/guide/demo.ts";
  import { demoRoute, reportUrl } from "#lib/site.ts";

  const { data } = $props();
  holdHeadings(
    () => data.parts.map(({ id, title: name, number }) => ({ id, name, number })),
    "Parts of the guide",
  );

  /** What has a number: a place in the world, or a stop inside a cave with the number of its part and a letter. */
  interface Station {
    label: string;
    name: string;
    /** The heading that names it. */
    id: string;
    spot: { x: number; y: number; height?: number; inside?: string };
  }
  const stations = $derived(
    data.parts.flatMap(({ id, number, title: name, spot, sections }): Station[] => [
      ...(spot && number ? [{ label: `${number}`, name, id, spot }] : []),
      ...sections.flatMap(({ id: stopId, title: stop, spot: own }) =>
        own ? [{ label: own.label, name: stop, id: stopId, spot: own }] : [],
      ),
    ]),
  );

  let map = $state<SpotMap>();
  /** The label of the station that the map shows. */
  let chosen = $state<string>();
  const shown = $derived(stations.find(({ label }) => label === chosen));
  /** Whether scripts run, so that the numbers can move the map. */
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => {
    ready = true;
    follow();
  });
  /**
   * The map marks the last station whose heading has come to the top of the window, where a link to it puts it. So a
   * link and the map always name the same one, however short its text is.
   */
  function follow() {
    const line = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 8;
    const last = stations.findLast(({ id }) => {
      const part = document.getElementById(id)!;
      // A stop comes to rest below the heading that is held.
      return (
        part.getBoundingClientRect().top <=
        line + parseFloat(getComputedStyle(part).scrollMarginTop)
      );
    });
    // Nothing is marked until the first part is reached, and above it the first one stays.
    const next = last ?? (chosen === undefined ? undefined : stations[0]);
    if (!next || next.label === chosen) return;
    chosen = next.label;
    map?.follow(next.label);
  }

  const pins = $derived(
    stations.map(({ label, name, spot }) => ({ label, name, ...spot, isInsideOnly: true })),
  );
  async function show(label: string) {
    chosen = label;
    await toMap();
    map?.go(label);
  }
  function toStation(label: string) {
    chosen = label;
    map?.mark(label);
    const { id } = stations.find((each) => each.label === label)!;
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }
</script>

<svelte:window onscroll={follow} />

<Head
  title={titled(title)}
  description="Walkthrough of the Ardenfall Demo: the shipwreck beach, the Katsowa Coastal Cavern, Bisawa, both quests and the floating islands."
  path={demoRoute}
/>

{#snippet spotMap()}
  <SpotMap
    bind:this={map}
    bind:isLost
    href="/map"
    {pins}
    dots={[]}
    names={data.names}
    insides={data.insides}
    onPick={toStation}
  />
{/snippet}

<Scene picture={data.scene} position="50% 60%" alt="The beach where the Demo starts">
  <Title name={title} />
</Scene>

{#snippet opening()}
  <div class="opening">
    <Opening pieces={[{ text: intro }]} />
    <Chips
      label="Parts of the guide"
      chips={data.parts.map(({ id, title: name }) => ({ href: `#${id}`, title: name }))}
    />
  </div>
{/snippet}
{#snippet number(label: string, name: string)}
  <Show
    number={label}
    {name}
    isChosen={chosen === label}
    onShow={ready && !isLost ? () => void show(label) : undefined}
  />
{/snippet}
{#snippet scene({
  src,
  srcset,
  width,
  height,
  alt,
}: (typeof data.parts)[number]["pictures"][number])}
  <img
    class="scene"
    {src}
    {srcset}
    {width}
    {height}
    {alt}
    sizes="(max-width: 62rem) 100vw, 42rem"
    loading="lazy"
  />
{/snippet}
{#snippet links(all: { name: string; href: string }[])}
  {#if all.length > 0}
    <p class="more">
      {#each all as { name, href } (href)}<a {href}>{name}</a>{/each}
    </p>
  {/if}
{/snippet}

<Page
  above={opening}
  map={spotMap}
  isMapFirst
  label="Map of the Demo"
  chosen={shown && { id: shown.id, name: `${shown.label}. ${shown.name}` }}
>
  {#each data.parts as part (part.id)}
    {@const own = part.number}
    {#snippet station()}{@render number(`${own}`, part.title)}{/snippet}
    <Part id={part.id} title={part.title} mark={own ? station : undefined}>
      {#if part.portrait}
        <img
          class="portrait"
          src={part.portrait.src}
          srcset={part.portrait.srcset}
          sizes="13rem"
          width="480"
          height="600"
          alt={part.portrait.alt}
        />
      {/if}
      <!-- Each picture stands above the paragraph that it shows. -->
      {#each part.text as pieces, at (at)}
        {@const picture = part.pictures[at]}
        {#if picture}{@render scene(picture)}{/if}
        <p><Pieces {pieces} /></p>
      {/each}
      {#if part.medals.length > 0}
        <div class="medals"><Medals medals={part.medals} isSmall /></div>
      {/if}
      {#each part.sections as section (section.title)}
        {@const label = section.spot?.label}
        {#snippet stop()}{@render number(label!, section.title)}{/snippet}
        <Part id={section.id} title={section.title} level="h3" mark={label ? stop : undefined}>
          {#if section.picture}{@render scene(section.picture)}{/if}
          {#each section.text as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
          {@render links(section.more)}
        </Part>
      {/each}
      {@render links(part.more)}
    </Part>
  {/each}
  <p class="basis"><a href={reportUrl}>Report a mistake</a></p>
</Page>
<Overview />

<style>
  .scene {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 2;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  .portrait {
    float: right;
    width: min(38%, 13rem);
    height: auto;
    margin: 0 0 var(--space-2) var(--space-4);
    clip-path: var(--chipped);
  }
  p + .scene,
  .scene + p,
  p + p {
    margin-top: var(--space-3);
  }
  .basis {
    margin-top: var(--space-part);
  }
  /* The text is half as wide as the page, so half as many stand in a line. */
  .medals {
    margin-top: var(--space-3);
    --in-line: 4;
  }
  .more {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    margin-top: var(--space-2);
  }
</style>
