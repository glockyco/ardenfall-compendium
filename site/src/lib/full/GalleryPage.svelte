<script lang="ts">
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import { galleryName, galleryPath, guessName, guessPath } from "#lib/site.ts";
  import Cards from "./Cards.svelte";
  import Chips from "./Chips.svelte";
  import { choiceIn, choices, type GalleryCard, queryOf } from "./gallery.ts";
  import type { GalleryPageData } from "./gallery.server.ts";
  import { tieMap } from "./maptie.svelte.ts";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import { viewOf } from "./photos.ts";
  import PictureLines from "./PictureLines.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: GalleryPageData } = $props();

  /** The id of the kind that the page shows. Nothing shows all of them. */
  let show = $state("");
  let isMap = $state(false);
  /** Without scripts the page shows all pictures and no choice. */
  let isReady = $state(false);

  const all = $derived(data.regions.flatMap(({ pictures }) => pictures));
  const chosen = $derived(choices.find(({ id }) => id === show));
  const isShown = ({ kind }: { kind: string }) => !chosen || kind === chosen.id;
  const some = $derived(all.filter(isShown));
  const chips = $derived([
    { href: queryOf("", isMap) || "?", title: "All", count: all.length, isCurrent: !chosen },
    ...choices.map(({ id, title }) => ({
      href: queryOf(id, isMap),
      title,
      count: all.filter(({ kind }) => kind === id).length,
      isCurrent: id === show,
    })),
  ]);

  function pick(query: string) {
    ({ show, isMap } = choiceIn(query));
    history.replaceState(history.state, "", location.pathname + queryOf(show, isMap));
  }
  onMount(() => {
    ({ show, isMap } = choiceIn(location.search));
    isReady = true;
  });
  const tie = tieMap<GalleryCard>({ rows: () => marks });
  /** Whatever a picture shows, its mark says only that it was taken there. The view of each would hide the others. */
  const marks: GalleryCard[] = $derived(
    isMap
      ? some.map((one) => ({
          ...one,
          kind: "pictures",
          round: one.id === tie.chosen ? one.round : [],
        }))
      : [],
  );
</script>

<Head
  title={titled(galleryName)}
  description="{all.length} pictures of the places, creatures and people of Ardenfall, each also as a wallpaper."
  path={galleryPath}
/>

<!-- After a choice its pictures or the map begin at once. -->
<Scene picture={chosen || isMap ? undefined : data.scene} isLow>
  <Title name={galleryName}>
    {#snippet kind()}{all.length} screenshots from the game{/snippet}
  </Title>
</Scene>
{#snippet above()}
  <div class="choose" class:for-scripts={!isReady}>
    <Chips label="Show" {chips} onPick={pick} />
    <div class="views" role="group" aria-label="Show the pictures as">
      {#each [["List", false], ["Map", true]] as const as [name, isOn] (name)}
        <button
          type="button"
          aria-pressed={isMap === isOn}
          onclick={() => pick(queryOf(show, isOn))}
        >
          {name}
        </button>
      {/each}
    </div>
  </div>
{/snippet}
{#snippet game_()}
  <Part title={guessName} href={guessPath}>
    <p>You see five other pictures and mark on the map where each was taken.</p>
  </Part>
{/snippet}

{#if isMap}
  {#snippet map()}
    <PlaceMap
      rows={marks}
      centre={undefined}
      name={galleryName}
      names={data.names}
      whole="Show all pictures"
      worldMap={null}
      legend="Each mark stands where the camera stood, or at the entrance of a cave."
    />
  {/snippet}
  <Page {above} {map} isMapKept label="Where the pictures were taken">
    {#each data.regions as { id, title, href, pictures } (id)}
      {@const own = pictures
        .filter(isShown)
        .map((one) => ({ ...one, href: one.href + queryOf(show) }))}
      {#if own.length > 0}<Part {id} {title} {href}><Cards items={own} isBeside /></Part>{/if}
    {/each}
  </Page>
{:else if chosen}
  <Page {above} below={game_}>
    <Part title={chosen.title}><PictureLines pictures={some} query={queryOf(chosen.id)} /></Part>
  </Page>
{:else}
  <Page
    {above}
    below={game_}
    isHeld
    hasJumps={false}
    parts={data.regions.map(({ id, title, pictures }) => ({
      id,
      title,
      look: viewOf(pictures[0]?.picture),
    }))}
  >
    {#each data.regions as { id, title, href, pictures } (id)}
      <Part {id} {title} {href}><PictureLines {pictures} /></Part>
    {/each}
  </Page>
{/if}

<style>
  .choose {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .views {
    display: flex;
    flex: none;
    gap: 2px;
    margin-top: var(--space-3);
    overflow: hidden;
    clip-path: var(--chipped);
  }
  .views button {
    min-width: 5.5rem;
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    border: 0;
    background: var(--panel);
    color: var(--ink-soft);
    font: var(--font-name);
    cursor: pointer;
  }
  .views button:hover {
    color: var(--beam);
  }
  .views button:focus-visible {
    outline-offset: -4px;
  }
  .views [aria-pressed="true"] {
    background: var(--panel-raised);
    box-shadow: inset 0 -4px var(--beam);
    color: var(--ink);
  }
  /* A phone has the switch first, as wide as the page, because the kinds below it lie in a line that a finger moves. */
  @media (max-width: 40rem) {
    .choose {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
    }
    .views {
      order: -1;
    }
    .views button {
      flex: 1;
    }
  }
</style>
