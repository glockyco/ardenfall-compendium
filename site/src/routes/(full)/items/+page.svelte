<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import Icon from "#lib/full/Icon.svelte";

  const { data } = $props();
  const slug = (type: string) => type.toLowerCase().replace(/[^a-z0-9]+/g, "-");
</script>

<Head title="Items - Ardenfall Compendium" description="All {data.count} items of Ardenfall." />

<div class="page">
  <h1>Items</h1>
  <nav aria-label="Kinds of items">
    {#each data.kinds as { type, list } (type)}
      <a href="#{slug(type)}">{type} <small>{list.length}</small></a>
    {/each}
  </nav>
  {#each data.kinds as { type, list } (type)}
    <section id={slug(type)}>
      <h2>{type}</h2>
      <ul>
        {#each list as { address, name, icon } (address)}
          <li><a href="/items/{address}"><Icon src={icon} size={32} />{name}</a></li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .page {
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.25rem;
    margin-top: var(--space-3);
  }
  nav a {
    min-height: 2rem;
  }
  small {
    color: var(--ink-soft);
    font-size: 1rem;
  }
  section {
    margin-top: var(--space-5);
  }
  h2 {
    font-size: var(--title-3);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr));
    gap: 0 var(--space-3);
    margin-top: var(--space-2);
  }
  li a {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 2.75rem;
    color: var(--ink);
    line-height: 1.2;
    text-decoration: none;
  }
  li a:hover {
    color: var(--beam);
  }
</style>
