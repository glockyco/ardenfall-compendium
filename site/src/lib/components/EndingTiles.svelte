<script lang="ts">
  import { toneOf, type Ending } from "#lib/guide/content.ts";
  import Medallion from "./Medallion.svelte";

  interface Props {
    endings: Ending[];
    /** The icon of each achievement on Steam, by the id of the ending. */
    icons: Record<string, string>;
    /** The page that explains the endings, when it isn't this one. */
    page?: string;
    /** The address of each ending, by its id, where a page tells about them in other parts. */
    hrefs?: Record<string, string> | undefined;
  }
  const { endings, icons, page = "", hrefs }: Props = $props();
</script>

<!-- The parent is the container whose width decides between columns and rows. -->
<ul>
  {#each endings as ending (ending.id)}
    <li>
      <a href={hrefs?.[ending.id] ?? `${page}#${ending.id}`}>
        <Medallion icon={icons[ending.id] ?? ""} tone={toneOf(ending.pin)} />
        <strong>{ending.achievement}</strong>
        <span class="action">{ending.action}</span>
      </a>
    </li>
  {/each}
</ul>

<style>
  ul {
    --medallion: clamp(4.5rem, 13cqi, 9rem);
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-2);
  }
  a {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 100%;
    padding-bottom: 0.25rem;
    color: var(--ink);
    text-align: center;
    text-decoration: none;
  }
  strong {
    margin-top: 0.5rem;
    font: 700 clamp(1.1875rem, 2.1cqi, 1.75rem) / 1.02 var(--display);
    text-wrap: balance;
    transition: color var(--quick);
  }
  a:hover strong {
    color: var(--beam);
  }
  .action {
    max-width: 14rem;
    margin-top: 0.375rem;
    color: var(--ink-soft);
    font-size: clamp(1rem, 1.5cqi, 1.1875rem);
    line-height: 1.25;
    text-wrap: balance;
  }

  @container (max-width: 34rem) {
    ul {
      --medallion: 4.5rem;
      grid-template-columns: 1fr;
      gap: var(--space-1);
    }
    a {
      display: grid;
      grid-template-columns: auto 1fr;
      column-gap: 0.875rem;
      padding: 0;
      text-align: left;
    }
    a > :global(:first-child) {
      grid-row: 1 / 3;
    }
    strong {
      align-self: end;
      margin: 0;
      font-size: 1.375rem;
    }
    .action {
      align-self: start;
      max-width: none;
      margin: 0.1rem 0 0;
    }
  }
</style>
