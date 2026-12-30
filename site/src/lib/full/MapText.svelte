<script lang="ts">
  import { tick } from "svelte";
  import { page } from "$app/state";
  import { kinds, marksOf, type Inside, type ItemSpots, type Mark, type MarkRow } from "./marks.ts";
  import { tieMap } from "./maptie.svelte.ts";
  import NoMap from "./NoMap.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import RowList from "./RowList.svelte";
  import type { Row } from "./rows.ts";

  interface Props {
    /** The rows that the page comes with. */
    rows: readonly MarkRow[];
    /** What stopped the map. */
    reason: unknown;
  }
  /** What the world map shows, as a list for a browser that can't draw it. It reads the same addresses. */
  const { rows, reason }: Props = $props();

  interface Listed {
    /** The item or the interior that the address asks for. */
    title?: { name: string; href: string };
    parts: { title: string; rows: Row[] }[];
    /** The entry that the address asks for. */
    chosen?: string;
    isInside: boolean;
  }
  /** What the address asks for. */
  let answer = $state.raw<Listed>();
  let failed = $state(false);
  // No map, only the row that the address asks for.
  const tie = tieMap({ rows: () => [] });

  async function load<T>(path: string): Promise<T> {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return (await response.json()) as T;
  }
  /** One entry for each row, with the id of its first mark. What lies in an interior needs no name of it. */
  const entriesOf = (marks: readonly Mark[], within?: string): Row[] =>
    [...Map.groupBy(marks, ({ row }) => row)].map(([row, [first]]) => ({
      id: first!.id,
      kind: row.kind,
      name: row.name,
      ...(row.href ? { href: row.href } : {}),
      ...(row.unconfirmed ? { unconfirmed: row.unconfirmed } : {}),
      lines: [
        ...(row.where && row.where !== row.name && row.where !== within ? [row.where] : []),
        ...row.lines,
        ...(row.unconfirmed ? [`Unconfirmed. ${row.unconfirmed}`] : []),
      ].map((text) => [{ text }]),
      spots: [],
    }));
  const partsOf = (entries: readonly Row[]) =>
    kinds.flatMap(({ id, title }) => {
      const own = entries.filter(({ kind }) => kind === id);
      return own.length > 0 ? [{ title, rows: own }] : [];
    });

  async function read(asked: Pick<URLSearchParams, "get">): Promise<Listed> {
    const [within, item, find] = ["inside", "item", "find"].map((name) => asked.get(name));
    const insides = within ? await load<Inside[]>("/map/interiors.json") : [];
    const place = insides.find(({ address }) => address === within);
    if (item) {
      const spots = await load<ItemSpots>(`/map/items/${item}.json`);
      const own = place ? (spots.inside[place.address] ?? []) : spots.rows;
      // An item that lies only in interiors has nothing on the world map.
      const all = own.length > 0 ? own : Object.values(spots.inside).flat();
      return {
        title: { name: spots.name, href: `/items/${item}` },
        parts: partsOf(entriesOf(marksOf(all), place?.name)),
        isInside: place !== undefined,
      };
    }
    // An interior without a map of its own still has its mark.
    const mark =
      asked.get("mark") ?? find ?? (within && !place ? `interiors/${within}` : undefined);
    let marks = marksOf(place?.rows ?? rows);
    if (!place && mark && !marks.some(({ id }) => id === mark)) {
      const kind = mark.split("/")[0];
      const all = marksOf([...rows, ...(await load<MarkRow[]>("/map/marks.json"))]);
      marks = [...marks, ...all.filter(({ row }) => row.kind === kind && !rows.includes(row))];
    }
    const chosen = marks.find(({ id }) => id === mark)?.row;
    const entries = entriesOf(
      marks.filter(({ row }) => place || row === chosen || !row.unconfirmed),
      place?.name,
    );
    const first = marks.find(({ row }) => row === chosen);
    return {
      ...(place ? { title: { name: place.name, href: `/places/${place.address}` } } : {}),
      parts: partsOf(entries),
      ...(chosen && first ? { chosen: first.id } : {}),
      isInside: place !== undefined,
    };
  }

  /** Without scripts nobody reads the address, so the page comes with everything that is certain. */
  const listed = $derived<Listed | undefined>(
    import.meta.env.SSR
      ? {
          parts: partsOf(entriesOf(marksOf(rows.filter((row) => !row.unconfirmed)))),
          isInside: false,
        }
      : answer,
  );

  // A link to the map can stand on the map, such as one in the search, and changes only the address.
  $effect(() => {
    const { searchParams } = page.url;
    let isOld = false;
    void read(searchParams)
      .then(async (next) => {
        if (isOld) return;
        failed = false;
        answer = next;
        tie.chosen = next.chosen;
        await tick();
        if (next.chosen) document.getElementById(next.chosen)?.scrollIntoView({ block: "center" });
      })
      .catch((error: unknown) => {
        console.error(error);
        if (isOld) return;
        failed = true;
        answer = { parts: partsOf(entriesOf(marksOf(rows))), isInside: false };
      });
    return () => (isOld = true);
  });
</script>

{#snippet outside()}<a href="/map">World map</a>{/snippet}

<Page>
  <NoMap {reason} children={listed?.isInside ? outside : undefined} />
  {#if failed}<p role="status">Some places didn't load.</p>{/if}
  {#if listed?.title}
    <h2><a href={listed.title.href}>{listed.title.name}</a></h2>
    {#if listed.parts.length === 0}<p>No known place.</p>{/if}
  {/if}
  {#each listed?.parts ?? [] as { title, rows: entries } (title)}
    <Part {title} level={listed?.title ? "h3" : "h2"}>
      <RowList rows={entries} />
    </Part>
  {/each}
</Page>

<style>
  h2 {
    margin: var(--space-part) 0 var(--space-3);
    font-size: var(--title-part);
    line-height: 1;
  }
</style>
