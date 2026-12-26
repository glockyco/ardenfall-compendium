<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import Pieces from "#lib/full/Pieces.svelte";
  import type { Photo } from "#lib/full/photos.ts";
  import { intro, title } from "#lib/guide/rules.ts";
  import { reportUrl, rulesPath } from "#lib/site.ts";

  const { data } = $props();
  type Table = Extract<(typeof data.parts)[number]["blocks"][number], { kind: "table" }>;
  /** A table of two short numbers would tear them apart at the full width. */
  const isShort = ({ head, rows }: Table) =>
    head.length === 2 && rows.every((cells) => cells.flat().every(({ text }) => text.length < 8));
</script>

<Head
  title={titled(title)}
  description="Healing, armor, bounty, stolen things, merchants, skills, potions and levels in the Ardenfall Demo, with the numbers."
  path={rulesPath}
/>

{#snippet scene(photo: Photo, isFirst: boolean)}
  <img
    class="scene"
    src={photo.src}
    srcset={photo.srcset}
    sizes="(max-width: 62rem) 100vw, 44rem"
    width={photo.width}
    height={photo.height}
    alt=""
    loading={isFirst ? "eager" : "lazy"}
  />
{/snippet}

<div class="layout">
  <div class="opening">
    <h1>{title}</h1>
    <p class="lead">{intro}</p>
  </div>
  <nav aria-label="On this page">
    <ul>
      {#each data.parts as { id, title: name } (id)}<li><a href="#{id}">{name}</a></li>{/each}
    </ul>
  </nav>
  <div class="text">
    {#if data.pictures.top}{@render scene(data.pictures.top, true)}{/if}
    {#each data.parts as { id, title: name, blocks } (id)}
      <section aria-labelledby={id}>
        <h2 {id}>{name}</h2>
        {#if id === "spells" && data.pictures.spells}{@render scene(
            data.pictures.spells,
            false,
          )}{/if}
        {#each blocks as block, at (at)}
          {#if block.kind === "text"}<p><Pieces pieces={block.pieces} /></p>
          {:else if block.kind === "list"}
            <ul class="points">
              {#each block.lines as pieces, line (line)}<li><Pieces {pieces} /></li>{/each}
            </ul>
          {:else}
            <table class:short={isShort(block)}>
              <thead>
                <tr>
                  {#each block.head as name, column (column)}
                    {#if name}<th scope="col">{name}</th>{:else}<td></td>{/if}
                  {/each}
                </tr>
              </thead>
              <tbody>
                {#each block.rows as cells, row (row)}
                  <tr>
                    {#each cells as pieces, column (column)}
                      {#if column === 0}<th scope="row"><Pieces {pieces} /></th>
                      {:else}<td><Pieces {pieces} /></td>{/if}
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          {/if}
        {/each}
      </section>
    {/each}
    <p class="basis"><a href={reportUrl}>Report a mistake</a></p>
  </div>
</div>

<style>
  .layout {
    padding: var(--space-4) var(--sides) var(--space-6);
  }
  h1 {
    font-size: var(--title-page);
  }
  .lead {
    max-width: 44rem;
    margin-top: var(--space-3);
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  nav {
    margin-top: var(--space-3);
  }
  nav ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
  }
  nav a {
    display: inline-block;
    padding: 0.3rem 0;
  }
  .text {
    margin-top: var(--space-4);
  }
  section {
    margin-top: var(--space-part);
  }
  h2 {
    margin-bottom: var(--space-3);
    font-size: var(--title-part);
  }
  section > :global(* + *):not(h2) {
    margin-top: var(--space-2);
  }
  .scene {
    width: 100%;
    height: auto;
    aspect-ratio: 2.1;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  section > .scene {
    margin-bottom: var(--space-3);
  }
  .points {
    display: grid;
    gap: var(--space-2);
  }
  .points li {
    position: relative;
    padding-left: 1.25rem;
  }
  .points li::before {
    content: "";
    position: absolute;
    top: 0.62em;
    left: 0.125rem;
    width: 0.4rem;
    height: 0.4rem;
    background: var(--accent);
    rotate: 45deg;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    line-height: 1.3;
    text-align: left;
  }
  section > table {
    margin-block: var(--space-3);
  }
  th,
  td {
    padding: 0.55rem var(--space-3) 0.55rem 0;
    vertical-align: top;
  }
  :is(th, td):last-child {
    padding-right: 0;
  }
  .short {
    width: min(100%, 24rem);
  }
  thead th {
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
    vertical-align: bottom;
  }
  tbody tr {
    border-top: 1px solid var(--line);
  }
  tbody th {
    font-weight: 800;
  }
  .basis {
    margin-top: var(--space-5);
    padding-top: var(--space-3);
    border-top: 1px solid var(--line);
  }
  @media (max-width: 40rem) {
    th,
    td {
      padding-right: 0.75rem;
    }
    tbody :is(th, td) {
      font-size: var(--text-small);
    }
  }
  /* The parts stay in view beside the text. */
  @media (min-width: 62.01rem) {
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 44rem) minmax(12rem, 1fr);
      column-gap: var(--space-6);
    }
    .opening {
      grid-column: 1 / -1;
    }
    nav {
      grid-area: 2 / 2;
      margin-top: var(--space-4);
    }
    nav ul {
      position: sticky;
      top: calc(var(--header) + 1rem);
      display: grid;
    }
    .text {
      grid-area: 2 / 1;
    }
  }
</style>
