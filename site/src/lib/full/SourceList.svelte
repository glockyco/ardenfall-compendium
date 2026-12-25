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
    /** Whether the map shows what is unconfirmed, because the reader has unfolded it. */
    hasDoubts?: boolean;
  }
  /** Every source of a version, by the way in which a player gets it. */
  let { sources, chosen, onShow, hasDoubts = $bindable(false) }: Props = $props();
</script>

{#snippet list(rows: readonly SourceRow[])}
  <Rows wide>
    {#each rows as row (row.id)}
      {@const { id, name, href, many, value, unit, lines, isTheft, face, kind, unconfirmed } = row}
      {@const isUnsure = unconfirmed !== undefined}
      {#snippet mark()}
        <span class="figure" class:drawn={!face}>
          {#if face}
            <span class="face" class:beast={kind === "creatures"}>
              <img src={face} width="52" height="52" alt="" loading="lazy" />
            </span>
          {/if}
          <span class="mark">
            {#if onShow && row.spots.length > 0}
              <Show
                {kind}
                {name}
                unconfirmed={isUnsure}
                isChosen={id === chosen}
                onShow={() => onShow(id)}
              />
            {:else}<KindIcon id={kind} unconfirmed={isUnsure} />{/if}
          </span>
        </span>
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
        isTall
        {mark}
      />
    {/each}
  </Rows>
{/snippet}

{#snippet above(notes: readonly (readonly Piece[])[])}
  {#each notes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
{/snippet}

{#each sources.groups as { id, title, notes, rows, open } (id)}
  <Part {title} level="h3">
    {@render above(notes)}
    {@render list(rows.slice(0, open))}
    {#if rows.length > open}
      <More title="{rows.length - open} more">{@render list(rows.slice(open))}</More>
    {/if}
  </Part>
{/each}
{#if sources.unsure.rows.length > 0}
  <More
    title="{sources.unsure.rows.length} unconfirmed"
    onToggle={(isOpen) => (hasDoubts = isOpen)}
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
  /* The mark lies on the face without a position of its own, so that its button can cover the row. */
  .figure {
    display: grid;
    width: 3.25rem;
    height: 3.25rem;
  }
  .figure > * {
    grid-area: 1 / 1;
  }
  /* A small one of the suns that the cards have. */
  .face {
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 50%;
    background: var(--sun-person);
  }
  .beast {
    background: var(--sun-creature);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
  }
  .mark {
    place-self: end;
    display: grid;
    place-items: center;
    margin: 0 0.375rem -0.125rem 0;
    width: 1.5rem;
    height: 1.5rem;
  }
  .mark > :global(button) {
    margin: 0;
  }
  .drawn .mark {
    width: 100%;
    height: 100%;
    margin: 0;
  }
  .drawn :global(svg) {
    width: 2rem;
    height: 2rem;
  }
</style>
