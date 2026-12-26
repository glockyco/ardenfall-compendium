<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Cards from "#lib/full/Cards.svelte";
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

  let map = $state<SpotMap>();
  /** The number of the part that the map shows. */
  let chosen = $state<number>();
  const shown = $derived(data.parts.find(({ number }) => number === chosen));
  /** Whether scripts run, so that the numbers can move the map. */
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => {
    ready = true;
    // The map marks the part that is being read, or the last one before it that has a place of its own.
    const seen = new IntersectionObserver(
      (entries) => {
        const own = entries.find(({ isIntersecting }) => isIntersecting)?.target;
        const at = data.parts.findIndex(({ id }) => own?.getAttribute("aria-labelledby") === id);
        const last = data.parts.slice(0, at + 1).findLast(({ spot }) => spot);
        if (!last) return;
        chosen = last.number;
        map?.mark(`${last.number}`);
      },
      { rootMargin: "-30% 0px -65%" },
    );
    for (const { id } of data.parts) seen.observe(document.getElementById(id)!.closest("section")!);
    return () => seen.disconnect();
  });

  afterNavigate(({ to, shallow }) => {
    if (!shallow) openFold(to?.url.hash.slice(1) ?? "");
  });

  const pins = $derived(
    data.parts.flatMap(({ number, title: name, spot }) =>
      spot ? [{ label: `${number}`, name, ...spot }] : [],
    ),
  );
  async function show(number: number) {
    chosen = number;
    await toMap();
    map?.go(`${number}`);
  }
  function toPart(number: number) {
    chosen = number;
    map?.mark(`${number}`);
    const part = data.parts.find((each) => each.number === number)!;
    document.getElementById(part.id)?.scrollIntoView({ block: "start" });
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
    onPick={(label) => toPart(Number(label))}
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
  chosen={shown && { id: shown.id, name: `${shown.number}. ${shown.title}` }}
>
  {#each data.parts as part (part.id)}
    <Part id={part.id} title={part.title}>
      {#snippet mark()}
        <Show
          number={part.number}
          name={part.title}
          isChosen={chosen === part.number}
          onShow={ready && !isLost && part.spot ? () => void show(part.number) : undefined}
        />
      {/snippet}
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
      <!-- Each picture stands above the paragraph that it shows, and the items below the first one. -->
      {#each part.text as pieces, at (at)}
        {@const scene = part.pictures[at]}
        {#if scene}
          <img
            class="scene"
            src={scene.src}
            srcset={scene.srcset}
            width={scene.width}
            height={scene.height}
            alt={scene.alt}
            sizes="(max-width: 62rem) 100vw, 42rem"
            loading="lazy"
          />
        {/if}
        <p><Pieces {pieces} /></p>
        {#if at === 0 && part.gear.length > 0}
          <div class="gear"><Cards items={part.gear} isFlat /></div>
          <p>The damage is that of a new character.</p>
        {/if}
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
        <Part id={section.id} title={section.title} level="h3">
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
  .gear {
    margin-block: var(--space-3);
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
