<script lang="ts">
  import type { SourceRow, VersionSources } from "./itemsources.ts";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import type { Piece } from "./links.ts";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Rows from "./Rows.svelte";
  import Show from "./Show.svelte";

  interface Props {
    sources: VersionSources;
    /** The id of the row that the map shows. */
    chosen?: string | undefined;
    /** Shows a row on the map. */
    onShow?: ((id: string) => void) | undefined;
    /** Tells when a reader unfolds the rest or what is unconfirmed, so that the map shows it too. */
    onRest?: ((isOpen: boolean) => void) | undefined;
    onDoubts?: ((isOpen: boolean) => void) | undefined;
  }
  /** The ways to get a version that a player is told first, and then all others. */
  const { sources, chosen, onShow, onRest, onDoubts }: Props = $props();
  const others = $derived(sources.rest.reduce((count, { rows }) => count + rows.length, 0));
</script>

{#snippet list(rows: readonly SourceRow[])}
  <Rows>
    {#each rows as row (row.id)}
      {@const { id, name, href, many, value, unit, lines, isTheft, face, kind, unconfirmed } = row}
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
        {value}
        {unit}
        {lines}
        tags={isTheft ? [{ text: "Theft", isCrime: true }] : []}
        isChosen={id === chosen}
        look={face
          ? { src: face, isAcross: false, figure: kind === "creatures" ? "creature" : "person" }
          : undefined}
        {mark}
      />
    {/each}
  </Rows>
{/snippet}

{#snippet above(notes: readonly (readonly Piece[])[])}
  {#each notes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
{/snippet}

{#if sources.rows.length > 0}
  <div>
    {@render above(sources.notes)}
    {@render list(sources.rows)}
  </div>
{/if}
{#if others > 0}
  <More title="{others} more" onToggle={onRest}>
    {#each sources.rest as { id, title, notes, rows } (id)}
      <Part {title} level="h3">
        {@render above(notes)}
        {@render list(rows)}
      </Part>
    {/each}
  </More>
{/if}
{#if sources.unsure.rows.length > 0}
  <More title="{sources.unsure.rows.length} unconfirmed" onToggle={onDoubts}>
    {@render above(sources.unsure.notes)}
    {@render list(sources.unsure.rows)}
  </More>
{/if}

<style>
  p {
    margin-bottom: var(--space-2);
    color: var(--ink-soft);
  }
</style>
