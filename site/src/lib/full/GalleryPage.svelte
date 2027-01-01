<script lang="ts">
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import { galleryName, galleryPath, guessName, guessPath } from "#lib/site.ts";
  import Cards from "./Cards.svelte";
  import Chips from "./Chips.svelte";
  import { choices, ON_MAP } from "./gallery.ts";
  import type { GalleryPageData } from "./gallery.server.ts";
  import { tieMap } from "./maptie.svelte.ts";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import { viewOf } from "./photos.ts";
  import PictureLines from "./PictureLines.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: GalleryPageData } = $props();

  /** The id of the choice, or `map`. Nothing shows all of them. */
  let show = $state("");
  /** Without scripts the page shows all pictures and no choice. */
  let isReady = $state(false);

  const all = $derived(data.regions.flatMap(({ pictures }) => pictures));
  const chosen = $derived(choices.find(({ id }) => id === show));
  const isMap = $derived(show === ON_MAP);
  const some = $derived(chosen ? all.filter(({ kind }) => kind === chosen.id) : []);
  const chips = $derived([
    { href: "?", title: "All", count: all.length, isCurrent: !chosen && !isMap },
    ...choices.map(({ id, title }) => ({
      href: `?show=${id}`,
      title,
      count: all.filter(({ kind }) => kind === id).length,
      isCurrent: id === show,
    })),
    { href: `?show=${ON_MAP}`, title: "Show on a map", isCurrent: isMap },
  ]);

  const pick = (href: string) => {
    show = new URLSearchParams(href).get("show") ?? "";
    history.replaceState(history.state, "", location.pathname + (show ? `?show=${show}` : ""));
  };
  onMount(() => {
    const asked = new URLSearchParams(location.search).get("show") ?? "";
    if (asked === ON_MAP || choices.some(({ id }) => id === asked)) show = asked;
    isReady = true;
  });
  tieMap({ rows: () => (isMap ? all : []) });
</script>

<Head
  title={titled(galleryName)}
  description="{all.length} pictures of the places, creatures and people of {game}, each also as a wallpaper."
  path={galleryPath}
/>

<!-- After a choice its pictures or the map begin at once. -->
<Scene picture={chosen || isMap ? undefined : data.scene} isLow>
  <Title name={galleryName} />
</Scene>
{#snippet above()}
  {#if !chosen && !isMap}
    <Opening>
      <p>Screenshots from the game. Each one leads to its place and is there as a wallpaper.</p>
    </Opening>
  {/if}
  <div class:for-scripts={!isReady}><Chips label="Show" {chips} onPick={pick} /></div>
{/snippet}
{#snippet game_()}
  {#if data.hasGame}
    <Part title={guessName} href={guessPath}>
      <p>You see five other pictures and mark on the map where each was taken.</p>
    </Part>
  {/if}
{/snippet}

{#if isMap}
  {#snippet map()}
    <PlaceMap
      rows={all}
      centre={undefined}
      name={galleryName}
      names={data.names}
      whole="Show all pictures"
      worldMap={null}
      legend="Each mark stands where the camera stood. For a cave, it is the entrance."
    />
  {/snippet}
  <Page {above} {map} isMapKept label="Where the pictures were taken">
    {#each data.regions as { id, title, href, pictures } (id)}
      <Part {id} {title} {href}><Cards items={pictures} isBeside /></Part>
    {/each}
  </Page>
{:else if chosen}
  <Page {above} below={game_}>
    <Part title={chosen.title}><PictureLines pictures={some} query="?show={chosen.id}" /></Part>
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
