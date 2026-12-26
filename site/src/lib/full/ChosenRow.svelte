<script lang="ts">
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import type { Piece } from "./links.ts";
  import { figureOf, viewOf, type Look, type Photo } from "./photos.ts";
  import Rows from "./Rows.svelte";

  /** A row of a page or one of its cards, as far as the map needs it. */
  export interface Chosen {
    id: string;
    name: string;
    href?: string;
    kind?: string;
    look?: Look;
    /** The small picture of whoever gives an item. */
    face?: string;
    picture?: Photo;
    isCutout?: boolean;
    many?: string;
    value?: string;
    unit?: string;
    lines?: readonly (readonly Piece[])[];
    line?: string | undefined;
    unconfirmed?: string;
  }
  /** What the map over a page has chosen, below the map, because its row lies behind it. */
  const { row }: { row: Chosen | undefined } = $props();
  const figure = $derived(row?.kind === "creatures" ? ("creature" as const) : ("person" as const));
  const look = $derived(
    row?.look ??
      (row?.face
        ? { src: row.face, isAcross: false, figure }
        : row?.isCutout
          ? figureOf(figure, row.picture)
          : viewOf(row?.picture)),
  );
</script>

<div>
  {#if row}<Rows>
      <ListRow
        name={row.name}
        href={row.href}
        many={row.many}
        value={row.value}
        unit={row.unit}
        {look}
        lines={row.lines ?? (row.line ? [[{ text: row.line }]] : [])}
        mark={row.kind && !look ? mark : undefined}
      />
    </Rows>{/if}
</div>

{#snippet mark()}
  {#if row?.kind}<KindIcon id={row.kind} unconfirmed={row.unconfirmed !== undefined} />{/if}
{/snippet}

<style>
  div {
    flex: none;
    /* Always as high, so that the map keeps its size when a reader chooses another mark. */
    height: 6.5rem;
    overflow-y: auto;
    padding: var(--space-1) var(--gutter);
    background: var(--panel);
  }
</style>
