<script lang="ts">
  import type { Link, RecipeFacts } from "../../../../pipeline/src/publish/document.ts";
  import ListRow from "./ListRow.svelte";
  import type { Piece } from "./links.ts";
  import Pieces from "./Pieces.svelte";
  import Rows from "./Rows.svelte";

  interface Props {
    recipe: RecipeFacts;
    icons: Record<string, string>;
    /** How a player learns it. */
    learned?: readonly Piece[];
  }
  const { recipe, icons, learned = [] }: Props = $props();

  /** The things that it takes in any case, and then each choice between several that have a property. */
  const fixed = $derived(recipe.ingredients.filter(({ items }) => items.length === 1));
  const choices = $derived(recipe.ingredients.filter(({ items }) => items.length !== 1));
  const skill = (range: { from: number; to: number | null }) =>
    range.to === null
      ? `${recipe.craft} ${range.from} or more`
      : range.from === 0
        ? `${recipe.craft} up to ${range.to}`
        : `${recipe.craft} ${range.from} to ${range.to}`;
</script>

{#if learned.length > 0}<p class="learned"><Pieces pieces={learned} /></p>{/if}
<div class="recipe">
  {#if fixed.length > 0}
    <div>
      <p>Ingredients</p>
      <Rows wide>
        {#each fixed as { count, items } (items[0]!.name)}
          {@render link(items[0]!, count > 1 ? `${count}` : null)}
        {/each}
      </Rows>
    </div>
  {/if}
  {#each choices as { count, name, items } (name)}
    <div>
      <p>{count === 1 ? "One ingredient" : `${count} of the same ingredient`} with {name}</p>
      <Rows wide>
        {#each items as item (item.name)}{@render link(item)}{/each}
      </Rows>
    </div>
  {/each}
  <div>
    <p>Makes</p>
    <Rows wide>
      {#each recipe.products as { item, skill: range } (item.name + (range?.from ?? ""))}
        {@render link(item, null, range ? skill(range) : null)}
      {/each}
    </Rows>
  </div>
</div>

{#snippet link({ name, address }: Link, many: string | null = null, note: string | null = null)}
  <ListRow
    {name}
    {many}
    href={address ? `/items/${address}` : undefined}
    icon={(address && icons[address]) ?? ""}
    lines={note ? [[{ text: note }]] : []}
  />
{/snippet}

<style>
  .recipe {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr));
    gap: var(--space-4) var(--space-5);
  }
  p {
    margin-bottom: var(--space-1);
    color: var(--ink-soft);
  }
  .learned {
    margin-bottom: var(--space-3);
  }
</style>
