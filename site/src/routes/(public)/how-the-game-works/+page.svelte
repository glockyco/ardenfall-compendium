<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Chips from "#lib/full/Chips.svelte";
  import ListRow from "#lib/full/ListRow.svelte";
  import Opening from "#lib/full/Opening.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Pieces from "#lib/full/Pieces.svelte";
  import Rows from "#lib/full/Rows.svelte";
  import Scene from "#lib/full/Scene.svelte";
  import Table from "#lib/full/Table.svelte";
  import Title from "#lib/full/Title.svelte";
  import { intro, title } from "#lib/guide/rules.ts";
  import { rulesPath } from "#lib/site.ts";

  const { data } = $props();
  type RulePart = (typeof data.parts)[number];
  const long = $derived(data.parts.filter(({ isBeside }) => !isBeside));
  const short = $derived(data.parts.filter(({ isBeside }) => isBeside));
</script>

<Head
  title={titled(title)}
  description="Numbers for healing, armor, bounties, stealing, merchants, skills, potions and levels in the Ardenfall Demo."
  path={rulesPath}
/>

{#snippet contents()}
  <div>
    <Opening pieces={[{ text: intro }]} />
    <Chips
      label="On this page"
      chips={[...long, ...short].map(({ id, title: name }) => ({ href: `#${id}`, title: name }))}
    />
  </div>
{/snippet}
{#snippet partsIn(parts: readonly RulePart[])}
  {#each parts as { id, title: name, blocks } (id)}
    <Part {id} title={name}>
      <div class="blocks">
        {#each blocks as block, at (at)}
          {#if block.kind === "text"}<p><Pieces pieces={block.pieces} /></p>
          {:else if block.kind === "rows"}
            <Rows>
              {#each block.rows as row (row.name)}<ListRow {...row} />{/each}
            </Rows>
          {:else}
            <Table
              title={block.head[0]!}
              columns={block.head.slice(1).map((label) => ({ label }))}
              groups={[
                {
                  id: `${id}-table`,
                  rows: block.rows.map(([first = "", ...cells]) => ({
                    id: `${id}-${first.toLowerCase().replaceAll(" ", "-")}`,
                    name: first,
                    cells,
                  })),
                },
              ]}
              isShort
            />
          {/if}
        {/each}
      </div>
    </Part>
  {/each}
{/snippet}
{#snippet beside()}{@render partsIn(short)}{/snippet}

<Scene picture={data.picture}><Title name={title} /></Scene>
<Page above={contents} side={beside}>{@render partsIn(long)}</Page>

<style>
  .blocks {
    display: grid;
    gap: var(--space-3);
  }
</style>
