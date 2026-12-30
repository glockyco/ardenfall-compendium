<script lang="ts">
  import { linesOf, type SourceRow, type VersionSources } from "./itemsources.ts";
  import { pocketOdds } from "./character/pockets.ts";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import type { Piece } from "./links.ts";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Rows from "./Rows.svelte";
  import Show from "./Show.svelte";
  import { linkOnce } from "./statlinks.ts";
  import { UNCONFIRMED_HINT } from "./words.ts";

  interface Props {
    sources: VersionSources;
    /** The id of the row that the map shows. */
    chosen?: string | undefined;
    /** Shows a row on the map. */
    onShow?: ((id: string) => void) | undefined;
  }
  /** The ways to get a version that a player is told first, and then all others. */
  const { sources, chosen, onShow }: Props = $props();
  // A page has one for each version, and a reader opens them one at a time.
  linkOnce();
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
        unit,
        pocket,
        finds,
        isTheft,
        face,
        kind,
        unconfirmed,
      } = row}
      {@const isUnsure = unconfirmed !== undefined}
      {#snippet mark()}
        {#if onShow && row.spots.length > 0}
          <Show
            {kind}
            {name}
            unconfirmed={isUnsure}
            isChosen={id === chosen}
            onShow={() => onShow(id)}
          />
        {:else}<KindIcon id={kind} unconfirmed={isUnsure} />{/if}
      {/snippet}
      <ListRow
        {id}
        {name}
        {href}
        {many}
        value={value ?? (pocket ? pocketOdds(pocket) : undefined)}
        unit={value === undefined && pocket ? "chance to pickpocket" : unit}
        {finds}
        lines={linesOf(row)}
        tags={isTheft ? [{ text: "Theft", isCrime: true }] : []}
        isChosen={id === chosen}
        look={face ? { src: face, figure: kind === "creatures" ? "creature" : "person" } : row.look}
        mark={row.look && row.spots.length === 0 ? undefined : mark}
      />
    {/each}
  </Rows>
{/snippet}

{#snippet above(notes: readonly (readonly Piece[])[])}
  {#each notes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
{/snippet}

{#snippet flown(isOpen: boolean)}
  {#if sources.flight?.isOpen === isOpen}
    <p class="flight"><Pieces pieces={sources.flight.pieces} /></p>
  {/if}
{/snippet}

{#if sources.rows.length > 0}
  <div>
    {@render above(sources.notes)}
    {@render list(sources.rows)}
    {@render flown(true)}
  </div>
{/if}
{#if others > 0}
  <More count={others} title="{others} more">
    {#each sources.rest as { id, title, notes, rows } (id)}
      <Part {title} level="h3">
        {@render above(notes)}
        {@render list(rows)}
      </Part>
    {/each}
    {@render flown(false)}
  </More>
{/if}
{#if sources.unsure.rows.length > 0}
  <More
    count={sources.unsure.rows.length}
    title="{sources.unsure.rows.length} unconfirmed"
    hint={UNCONFIRMED_HINT}
  >
    {@render above(sources.unsure.notes)}
    {@render list(sources.unsure.rows)}
  </More>
{/if}

<style>
  p {
    margin-bottom: var(--space-2);
    color: var(--ink-soft);
  }
  .flight {
    margin-top: var(--space-2);
  }
</style>
