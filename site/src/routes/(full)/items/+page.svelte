<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import Icon from "#lib/full/Icon.svelte";

  const { data } = $props();
</script>

<Head title="Items - Ardenfall Compendium" description="All {data.count} items of Ardenfall." />

<div class="page">
  <h1>Items</h1>
  <ul>
    {#each data.kinds as { url, title, covers, count, icons } (url)}
      <li>
        <a href={url}>
          <span class="icons">
            {#each icons as src (src)}<Icon {src} size={44} />{/each}
          </span>
          <strong>{title}</strong>
          <span class="covers">{covers}</span>
          <small>{count} {count === 1 ? "item" : "items"}</small>
        </a>
      </li>
    {/each}
  </ul>
</div>

<style>
  .page {
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  h1 {
    font-size: var(--title-2);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr));
    gap: 2px;
    margin-top: var(--space-4);
  }
  a {
    display: grid;
    align-content: start;
    height: 100%;
    padding: 1rem 1.1rem 1.1rem;
    background: var(--panel);
    color: var(--ink);
    line-height: 1.3;
    text-decoration: none;
  }
  a:hover {
    background: var(--panel-raised);
    color: var(--ink);
  }
  .icons {
    display: flex;
    gap: 0.75rem;
    min-height: 44px;
    margin-bottom: 0.75rem;
  }
  strong {
    font: 700 1.5rem/1.1 var(--display);
  }
  a:hover strong {
    color: var(--beam);
  }
  small {
    margin-top: 0.3rem;
    color: var(--ink-soft);
    font-size: 1rem;
  }
  @media (max-width: 40rem) {
    a {
      grid-template-columns: 1fr auto;
      column-gap: 1rem;
    }
    .icons {
      grid-area: 1 / 2 / span 3;
      align-items: center;
      margin: 0;
    }
    .icons :global(img:nth-child(n + 2)) {
      display: none;
    }
  }
</style>
