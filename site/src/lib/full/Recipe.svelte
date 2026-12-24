<script lang="ts">
  import type { RecipeFacts } from "../../../../pipeline/src/publish/document.ts";
  import ItemLink from "./ItemLink.svelte";

  const { recipe, icons }: { recipe: RecipeFacts; icons: Record<string, string> } = $props();
  const skill = (range: { from: number; to: number | null }) =>
    range.to === null
      ? `${recipe.craft} ${range.from} or more`
      : range.from === 0
        ? `${recipe.craft} up to ${range.to}`
        : `${recipe.craft} ${range.from} to ${range.to}`;
</script>

<div class="recipe">
  <div>
    <p>Ingredients</p>
    <ul>
      {#each recipe.ingredients as { count, name, items } (name)}
        <li>
          {#if items.length === 1 && items[0]}
            {count} <ItemLink to={items[0]} {icons} />
          {:else}
            <details>
              <summary>{count} of the same ingredient with <b>{name}</b></summary>
              <ul class="any">
                {#each items as item (item.name)}<li><ItemLink to={item} {icons} /></li>{/each}
              </ul>
            </details>
          {/if}
        </li>
      {/each}
    </ul>
  </div>
  <div>
    <p>Products</p>
    <ul>
      {#each recipe.products as product (product.item.name + (product.skill?.from ?? ""))}
        <li>
          <ItemLink to={product.item} {icons} />
          {#if product.skill}<small>{skill(product.skill)}</small>{/if}
        </li>
      {/each}
    </ul>
  </div>
</div>

<style>
  .recipe {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
    gap: var(--space-3) var(--space-4);
  }
  p {
    margin: 0 0 0.25rem;
    color: var(--ink-soft);
    font-size: 1rem;
    font-weight: 400;
  }
  summary {
    min-height: 1.75rem;
    cursor: pointer;
  }
  .any {
    padding: 0 0 0.5rem 1.1rem;
  }
  small {
    display: block;
    margin: -0.25rem 0 0.4rem 1.9rem;
    color: var(--ink-soft);
    font-size: 1rem;
  }
</style>
