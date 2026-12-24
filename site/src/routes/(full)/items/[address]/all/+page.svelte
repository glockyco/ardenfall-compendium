<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import SourceTable from "#lib/full/SourceTable.svelte";
  import { idOf } from "#lib/full/sources.ts";

  const { data } = $props();
</script>

<Head
  title="All sources of {data.name} - Ardenfall Compendium"
  description="Every place to get {data.name} in Ardenfall."
/>

<div class="page">
  <p><a href="/items/{data.address}">Back to {data.name}</a></p>
  <h1>All sources of {data.name}</h1>
  {#each data.versions as version, index (index)}
    {#if version.sources.length > 0}
      <section id={idOf(version)}>
        {#if data.versions.length > 1}<h2>{version.name}</h2>{/if}
        <SourceTable sources={version.sources} label="Where to get {version.name}" />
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
  h2 {
    margin-bottom: var(--space-3);
    font-size: var(--title-3);
  }
</style>
