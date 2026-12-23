<script lang="ts">
  import type { Ending } from "#lib/guide/content.ts";

  interface Props {
    endings: Ending[];
    /** The icon of each achievement on Steam, by the id of the ending. */
    icons: Record<string, string>;
    /** The page that explains the endings, when it isn't this one. */
    page?: string;
  }
  const { endings, icons, page = "" }: Props = $props();
</script>

<ul>
  {#each endings as ending (ending.id)}
    <li>
      <a href="{page}#{ending.id}">
        <img src={icons[ending.id]} alt="" width="72" height="72" />
        <strong>{ending.achievement}</strong>
        <span class="action">{ending.action}</span>
      </a>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 0.5rem;
  }
  a {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 100%;
    padding: 0.875rem 0.375rem 0.75rem;
    border-radius: var(--radius);
    background: var(--panel);
    color: var(--ink);
    text-align: center;
    text-decoration: none;
  }
  a:hover {
    background: var(--panel-raised);
  }
  img {
    border-radius: 6px;
  }
  strong {
    margin-top: 0.5rem;
    line-height: 1.15;
  }
  .action {
    margin-top: 0.25rem;
    color: var(--ink-soft);
    font-size: 1rem;
    line-height: 1.2;
  }

  @container (max-width: 34rem) {
    ul {
      grid-template-columns: 1fr;
      gap: 0.375rem;
    }
    a {
      display: grid;
      grid-template-columns: 3.25rem 1fr;
      column-gap: 0.875rem;
      padding: 0.5rem 0.875rem 0.5rem 0.5rem;
      text-align: left;
    }
    img {
      grid-row: 1 / 3;
      width: 3.25rem;
      height: 3.25rem;
    }
    strong {
      align-self: end;
      margin: 0;
    }
    .action {
      align-self: start;
      margin: 0;
    }
  }
</style>
