<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import ItemList from "#lib/full/ItemList.svelte";
  import { kinds, listUrl } from "#lib/full/kinds.ts";

  const { data } = $props();
</script>

<Head
  title="{data.title} - Ardenfall Compendium"
  description="All {data.title.toLowerCase()} in Ardenfall, with where to get them."
/>

<div class="page">
  <nav aria-label="Kinds of items">
    {#each kinds as kind (kind.id)}
      <a href={listUrl(kind)} aria-current={kind.id === data.id ? "page" : undefined}>
        {kind.title}
      </a>
    {/each}
  </nav>
  <p class="back"><a href="/items">All kinds of items</a></p>
  <h1>{data.title}</h1>
  {#key data.id}<ItemList listing={data.listing} label={data.title} />{/key}
</div>

<style>
  .page {
    padding: var(--space-3) var(--sides) var(--space-6);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.25rem;
  }
  nav a {
    display: inline-flex;
    align-items: center;
    min-height: 2.25rem;
    color: var(--ink-soft);
    text-decoration-color: transparent;
  }
  nav a:hover {
    color: var(--beam);
  }
  .back {
    display: none;
  }
  [aria-current] {
    color: var(--ink);
    font-weight: 800;
    text-decoration-color: var(--beam);
    text-decoration-thickness: 3px;
  }
  h1 {
    margin: var(--space-4) 0 var(--space-3);
    font-size: var(--title-2);
  }
  /* The twelve kinds would fill a third of a phone. */
  @media (max-width: 48rem) {
    nav {
      display: none;
    }
    .back {
      display: block;
    }
    h1 {
      margin-top: var(--space-2);
    }
  }
</style>
