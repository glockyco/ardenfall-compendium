<script lang="ts">
  import { game, titled } from "#lib/build.ts";
  import Head from "#lib/components/Head.svelte";
  import type { IslandsPage } from "#lib/full/islands.server.ts";
  import { textOf } from "#lib/full/links.ts";
  import { tieMap } from "#lib/full/maptie.svelte.ts";
  import Opening from "#lib/full/Opening.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Pieces from "#lib/full/Pieces.svelte";
  import { islandsPath } from "#lib/full/placelinks.ts";
  import PlaceMap from "#lib/full/PlaceMap.svelte";
  import RowList from "#lib/full/RowList.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Title from "#lib/full/Title.svelte";

  const { data }: { data: IslandsPage } = $props();
  const things = $derived([...data.known, ...data.unknown].flatMap(({ rows }) => rows));
  const marked = $derived([...data.ways, ...data.marks, ...things]);
  const parts = $derived([
    { id: "up", title: "The way up" },
    { id: "down", title: "The way down" },
    ...data.known,
    ...(data.unknown.length > 0 ? [{ id: "others", title: "Other islands" }] : []),
  ]);
  tieMap({ rows: () => marked });
</script>

<Head
  title={titled(data.name)}
  description="How to get up to the floating islands of {game} and what you find there. {textOf(
    data.intro,
  )}"
  path={islandsPath}
/>

<Scene picture={data.picture} position="50% {50 + 100 * (data.picture?.sky ?? 0)}%" alt={data.name}>
  <Title name={data.name} />
</Scene>

{#snippet above()}<Opening pieces={data.intro} />{/snippet}
{#snippet map()}
  <PlaceMap
    rows={marked}
    first={[...data.ways, ...data.marks]}
    centre={undefined}
    name={data.name}
    names={data.names}
    worldMap="/map"
  />
{/snippet}
{#snippet below()}
  {#each data.known as { id, title, way, rows } (id)}
    <Part {id} {title}>
      {#each way! as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
      <RowList {rows} />
    </Part>
  {/each}
  {#if data.unknown.length > 0}
    <Part id="others" title="Other islands">
      {#each data.unknown as { id, title, rows } (id)}
        <!-- Each says it, because names all over the site lead to one of them. -->
        <Part {id} {title} level="h3">
          <p>We don't know yet how to get up to this island.</p>
          <RowList {rows} />
        </Part>
      {/each}
    </Part>
  {/if}
{/snippet}

<Page {parts} {above} {map} isMapMain label="Map of the floating islands" {below}>
  <Part id="up" title="The way up"><RowList rows={data.ways} /></Part>
  <Part id="down" title="The way down">
    {#each data.down as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
  </Part>
</Page>

<style>
  p {
    margin-bottom: var(--space-3);
  }
</style>
