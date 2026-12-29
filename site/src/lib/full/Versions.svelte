<script lang="ts">
  import Pieces from "./Pieces.svelte";
  import SourceList from "./SourceList.svelte";
  import Table from "./Table.svelte";
  import type { VersionGroup, VersionText } from "./versiongroups.ts";

  interface Props {
    groups: readonly VersionGroup[];
    /** The version whose ways stand open. */
    now: string;
    /** Whether scripts run. Without them all ways of all versions stand open, and a name leads to its row. */
    isReady: boolean;
    onPick: (id: string) => void;
    /** The way that the map shows, and what the reader does with the ways. */
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
  }
  /**
   * Things that differ in a few numbers, such as the strengths of a spell. The chosen one opens and shows all ways to
   * get it. The others name only the best one.
   */
  const { groups, now, isReady, onPick, chosen, onShow }: Props = $props();
  const all = $derived(new Map(groups.flatMap(({ list }) => list.map((each) => [each.id, each] as const)))); // prettier-ignore
  const columns = $derived(groups[0]!.list[0]!.numbers.map(({ label }) => ({ label })));
</script>

{#snippet said({ when, text }: VersionText)}
  <p>
    {#if when}<b>{when}:</b>{/if}
    <Pieces pieces={typeof text === "string" ? [{ text }] : text} isRow />
  </p>
{/snippet}

{#each groups as { id, notes = [] } (id)}
  {#each notes as text, at (at)}{@render said(text)}{/each}
{/each}
<Table
  title="Version"
  isTitled
  {columns}
  groups={groups.map(({ list, ...group }) => ({
    ...group,
    rows: list.map(({ id, name, short, numbers }) => ({
      id,
      name,
      short,
      href: `#${id}`,
      cells: numbers.map(({ value, isLack = false, note }) => ({ text: value, isLack, note })),
    })),
  }))}
  chosen={isReady ? now : undefined}
  onPick={isReady ? onPick : undefined}
>
  {#snippet below({ id })}
    {@const { texts, way, sources, withoutSource, page } = all.get(id)!}
    {#each texts as text, at (at)}{@render said(text)}{/each}
    <p class="way" class:other={id === now}><Pieces pieces={way} isRow /></p>
    <div class="ways" class:other={id !== now}>
      {#if page}<p><a href={page}>{all.get(id)!.name}</a></p>{/if}
      <SourceList
        {sources}
        chosen={id === now ? chosen : undefined}
        onShow={isReady && id === now ? onShow : undefined}
      />
      {#if withoutSource}<p>{withoutSource}</p>{/if}
    </div>
  {/snippet}
</Table>

<style>
  p {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .ways {
    padding-top: var(--space-3);
  }
  .ways > p:not(:last-child) {
    margin-bottom: var(--space-3);
  }
  .way:not(.other) {
    display: block;
  }
  /* Without scripts nothing can open, so everything stands there. */
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .other {
      display: none;
    }
  }
</style>
