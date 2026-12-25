<script lang="ts">
  import type { Fold } from "#lib/guide/content.ts";
  import { picture } from "#lib/pictures.ts";
  import Rich from "./Rich.svelte";

  /** Something that only some readers need. An outcome looks different, so that nobody opens it by accident. */
  const { fold }: { fold: Fold } = $props();
</script>

<details id={fold.id}>
  <summary>{fold.title}</summary>
  <div>
    {#if fold.picture}
      <img
        {...picture(fold.picture.name)}
        sizes="(max-width: 40rem) 92vw, 20rem"
        width="720"
        height="480"
        alt={fold.picture.alt}
        loading="lazy"
      />
    {/if}
    {#each fold.body ?? [] as text, line (line)}<p><Rich {text} /></p>{/each}
    {#if fold.rows}
      <table>
        <tbody>
          {#each fold.rows as [head, cell] (head)}<tr>
              <th scope="row">{head}</th><td>{cell}</td>
            </tr>{/each}
        </tbody>
      </table>
    {/if}
  </div>
</details>

<style>
  details {
    border-block: 1px solid var(--line);
  }
  details + :global(details) {
    border-top: 0;
  }
  summary {
    text-wrap: balance;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: 0.6rem 0 0.65rem;
    color: var(--link);
    font-weight: 800;
    line-height: 1.25;
    list-style: none;
    cursor: pointer;
    transition: color var(--quick);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::after {
    content: "";
    flex: none;
    width: 0.6rem;
    height: 0.6rem;
    margin-right: 0.35rem;
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  [open] > summary::after {
    rotate: 225deg;
    translate: 0 0.15rem;
  }
  @media (prefers-reduced-motion: no-preference) {
    summary::after {
      transition:
        rotate var(--calm) var(--ease),
        translate var(--calm) var(--ease);
    }
  }
  summary:hover {
    color: var(--beam);
  }
  div {
    display: grid;
    gap: var(--space-2);
    padding-bottom: var(--space-3);
  }
  img {
    width: min(100%, 20rem);
    height: auto;
    clip-path: var(--chipped);
  }
  table {
    border-collapse: collapse;
  }
  th,
  td {
    padding: 0.35rem 0;
    text-align: left;
    vertical-align: top;
  }
  th {
    padding-right: var(--space-4);
    color: var(--ink-soft);
    font-weight: 400;
    white-space: nowrap;
  }
</style>
