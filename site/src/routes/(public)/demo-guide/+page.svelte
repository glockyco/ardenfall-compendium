<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Chips from "#lib/full/Chips.svelte";
  import { openFold } from "#lib/full/folds.ts";
  import { toMap } from "#lib/full/mapover.ts";
  import ListRow from "#lib/full/ListRow.svelte";
  import More from "#lib/full/More.svelte";
  import Opening from "#lib/full/Opening.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Pieces from "#lib/full/Pieces.svelte";
  import Rows from "#lib/full/Rows.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Show from "#lib/full/Show.svelte";
  import SpotMap from "#lib/full/SpotMap.svelte";
  import Title from "#lib/full/Title.svelte";
  import { intro, title } from "#lib/guide/demo.ts";
  import { demoPath, reportUrl } from "#lib/site.ts";

  const { data } = $props();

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
    // The map marks the station that is being read, or the last one before it. A stop lies within its part.
    const sections = stations.map(({ id }) => document.getElementById(id)!.closest("section")!);
    const seen = new IntersectionObserver(
      () => {
        const line = innerHeight * 0.35 + 1;
        const at = sections.findLastIndex((each) => each.getBoundingClientRect().top <= line);
        // Nothing is marked until the first part is reached, and above it the first one stays.
        const last = stations[at] ?? (chosen === undefined ? undefined : stations[0]);
        if (!last || last.label === chosen) return;
        chosen = last.label;
        map?.follow(last.label);
      },
      { rootMargin: "-30% 0px -65%" },
    );
    for (const section of sections) seen.observe(section);
    return () => seen.disconnect();
  });

  afterNavigate(({ to, shallow }) => {
    if (!shallow) openFold(to?.url.hash.slice(1) ?? "");
  });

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

<Head
  title={titled(title)}
  description="Walkthrough of the Ardenfall Demo: the shipwreck beach, the Katsowa Coastal Cavern, Bisawa, both quests and the floating islands."
  path={demoPath}
/>

<svelte:window onhashchange={() => openFold(location.hash.slice(1))} />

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
      {#if part.list.length > 0}
        <dl>
          {#each part.list as { name, pieces } (name)}
            <dt>{name}</dt>
            <dd><Pieces {pieces} /></dd>
          {/each}
        </dl>
      {/if}
      {#each part.sections as section (section.title)}
        {@const label = section.spot?.label}
        {#snippet stop()}{@render number(label!, section.title)}{/snippet}
        <Part id={section.id} title={section.title} level="h3" mark={label ? stop : undefined}>
          {#if section.picture}{@render scene(section.picture)}{/if}
          {#if section.steps.length > 0}
            <ol>
              {#each section.steps as pieces, at (at)}<li><Pieces {pieces} /></li>{/each}
            </ol>
          {/if}
          {#each section.text as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
          {#if section.rows.length > 0}
            <Rows>
              {#each section.rows as { name, look, lines } (name)}
                <ListRow {name} {look} {lines} />
              {/each}
            </Rows>
          {/if}
          {#if section.fold}
            <div class="fold" id={section.fold.id}>
              <More title={section.fold.title}><p>{section.fold.text}</p></More>
            </div>
          {/if}
          {@render links(section.more)}
        </Part>
      {/each}
      {@render links(part.more)}
    </Part>
  {/each}
  <p class="basis"><a href={reportUrl}>Report a mistake</a></p>
</Page>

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
  p + p,
  dl {
    margin-top: var(--space-3);
  }
  .basis {
    margin-top: var(--space-part);
  }
  ol {
    display: grid;
    gap: var(--space-1);
    padding-left: 1.4rem;
    list-style: decimal;
  }
  ol + p {
    margin-top: var(--space-2);
  }
  dd {
    margin: 0;
  }
  dt {
    font-weight: 800;
  }
  dd + dt {
    margin-top: var(--space-2);
  }
  .more {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    margin-top: var(--space-2);
  }
</style>
