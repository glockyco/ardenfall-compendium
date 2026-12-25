<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Doubt from "#lib/full/Doubt.svelte";
  import Chips from "#lib/full/Chips.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import RowList from "#lib/full/RowList.svelte";
  import type { Part as Rows } from "#lib/full/rows.ts";
  import Title from "#lib/full/Title.svelte";

  const { data } = $props();

  function split({ rows }: Rows) {
    return {
      sure: rows.filter(({ unconfirmed }) => !unconfirmed),
      // What we don't know has one reason for many rows.
      unsure: Map.groupBy(
        rows.filter(({ unconfirmed }) => unconfirmed),
        ({ unconfirmed }) => unconfirmed!,
      ),
    };
  }
</script>

<Head
  title={titled(`Everything in ${data.name}`)}
  description="Quests, shops, finds and creatures of {data.name} in {game}."
/>

<Page>
  <Title name="Everything in {data.name}">
    {#snippet kind()}<a href="/places/{data.address}">Back to {data.name}</a>{/snippet}
  </Title>
  {#if data.parts.length > 3}
    <Chips
      label="On this page"
      chips={data.parts.map(({ id, title, kind, rows }) => ({
        href: `#${id}`,
        title,
        kind,
        count: rows.length,
      }))}
    />
  {/if}
  {#each data.parts as part (part.id)}
    {@const { sure, unsure } = split(part)}
    <Part id={part.id} title={part.title}>
      {#if sure.length > 0}<RowList rows={sure} />{/if}
      {#each unsure as [reason, rows] (reason)}
        <p><Doubt text={reason} /></p>
        <RowList {rows} />
      {/each}
    </Part>
  {/each}
</Page>

<style>
  p {
    margin: var(--space-3) 0 var(--space-1);
  }
</style>
