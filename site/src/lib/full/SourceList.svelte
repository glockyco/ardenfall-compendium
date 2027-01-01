<script lang="ts">
  import { linesOf, type SourceRow, type VersionSources } from "./itemsources.ts";
  import { pocketOdds } from "./character/pockets.ts";
  import HomeList from "./HomeList.svelte";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import type { Piece } from "./links.ts";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Rows from "./Rows.svelte";
  import { linkOnce } from "./statlinks.ts";

  /** The ways to get a version that a player is told first, and then all others. */
  const { sources }: { sources: VersionSources } = $props();
  // A page has one for each version, and a reader opens them one at a time.
  linkOnce();
  /** So many of one kind stand open when a reader asks for all others. They begin with those that take the least effort. */
  const SOME = 8;
  const others = $derived(sources.rest.reduce((count, { rows }) => count + rows.length, 0));
</script>

{#snippet list(rows: readonly SourceRow[])}
  <Rows>
    {#each rows as row (row.id)}
      {@const {
        id,
        name,
        href,
        many,
        value,
        asks,
        unit,
        pocket,
        finds,
        homes,
        isTheft,
        face,
        kind,
      } = row}
      {#snippet mark()}<KindIcon id={kind} />{/snippet}
      <ListRow
        {id}
        {name}
        {href}
        {many}
        {asks}
        value={value ?? (pocket ? pocketOdds(pocket) : undefined)}
        unit={value === undefined && pocket ? "chance to pickpocket" : unit}
        {finds}
        lines={linesOf(row)}
        tags={isTheft ? [{ text: "Theft", isCrime: true }] : []}
        look={face ? { src: face, figure: kind === "creatures" ? "creature" : "person" } : row.look}
        mark={row.look && row.spots.length === 0 ? undefined : mark}
      >
        {#snippet below()}{#if homes}<HomeList {homes} />{/if}{/snippet}
      </ListRow>
    {/each}
  </Rows>
{/snippet}

{#snippet above(notes: readonly (readonly Piece[])[])}
  {#each notes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
{/snippet}

{#snippet flown(isOpen: boolean)}
  {#if sources.flight?.isOpen === isOpen}
    <p><Pieces pieces={sources.flight.pieces} /></p>
  {/if}
{/snippet}

{#if sources.rows.length > 0}
  <div class="flow">
    {@render above(sources.notes)}
    {@render list(sources.rows)}
    {@render flown(true)}
  </div>
{/if}
{#if others > 0}
  <More count={others} title="{others} more">
    {#each sources.rest as { id, title, notes, rows } (id)}
      <Part {title} level="h3">
        {@const limit = rows.length - SOME > SOME / 2 ? SOME : rows.length}
        {@render above(notes)}
        {@render list(rows.slice(0, limit))}
        {#if rows.length > limit}
          <More title="{rows.length - limit} more">{@render list(rows.slice(limit))}</More>
        {/if}
      </Part>
    {/each}
    {@render flown(false)}
  </More>
{/if}
