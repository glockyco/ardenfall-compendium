<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import SourceTable from "#lib/full/SourceTable.svelte";
  import { confirmed, idOf, isUnconfirmed } from "#lib/full/sources.ts";

  const { data } = $props();
</script>

<Head
  title="All sources of {data.name} - Ardenfall Compendium"
  description="Sources of {data.name} in Ardenfall."
/>

<div class="page">
  <p><a href="/items/{data.address}">Back to {data.name}</a></p>
  <h1>All sources of {data.name}</h1>
  {#each data.versions as version, index (index)}
    {#if version.sources.length > 0}
      {@const unsure = version.sources.filter(isUnconfirmed)}
      <section id={idOf(version)}>
        {#if data.versions.length > 1}<h2>{version.name}</h2>{/if}
        <SourceTable sources={confirmed(version.sources)} label="Sources of {version.name}" />
        {#if unsure.length > 0}
          <h3>Unconfirmed sources</h3>
          <SourceTable sources={unsure} label="Unconfirmed sources of {version.name}" />
        {/if}
      </section>
    {/if}
  {/each}
</div>

<style>
  .page {
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  h1 {
    margin-top: var(--space-2);
    font-size: var(--title-2);
  }
  section {
    container-type: inline-size;
    max-width: 60rem;
    margin-top: var(--space-5);
  }
  h3 {
    margin: var(--space-5) 0 var(--space-3);
  }
  h2 {
    margin-bottom: var(--space-3);
    font-size: var(--title-3);
  }
</style>
