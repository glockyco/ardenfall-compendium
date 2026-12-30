<script lang="ts">
  import { byHome, type Card } from "./castlist.ts";
  import KindIcon from "./KindIcon.svelte";
  import ListRow from "./ListRow.svelte";
  import Part from "./Part.svelte";
  import { figureOf } from "./photos.ts";
  import Pieces from "./Pieces.svelte";
  import type { Piece } from "./links.ts";
  import Rows from "./Rows.svelte";
  import { atPlace, splitPlace, spotName } from "./words.ts";

  interface Props {
    cards: readonly Card[];
    /** What stands above all of them, such as a region. */
    name: string;
    /** Whether each has a row, also who does nothing for a player. Else those stand in one sentence. */
    isWhole: boolean;
  }
  /** Many people with what a player gets from them, those of a town below its name. */
  const { cards, name: region, isWhole }: Props = $props();
  const groups = $derived(byHome(cards));
  const isTold = ({ line }: Card) => isWhole || line !== undefined;
  /** Such as `Ann in Westford, Ben north of Eastford`. */
  const others = (some: readonly Card[]): Piece[] =>
    some.flatMap(({ name, href, where = [], home, unconfirmed }, at) => [
      { text: at === 0 ? "" : ", " },
      { text: name, href },
      ...(home ? [] : where.flatMap(({ text, href: to }) => to ? [{ text: ` ${splitPlace(text)[0]}` }, { text: spotName(text), href: to }] : [{ text: /\d/.test(text) ? ` (${text})` : text }])), // prettier-ignore
      ...(unconfirmed ? [{ text: " (unconfirmed)" }] : []),
    ]);
</script>

{#snippet mark()}<KindIcon id="people" />{/snippet}
{#snippet group(own: readonly Card[], also: string)}
  {@const told = own.filter(isTold)}
  {@const rest = own.filter((card) => !isTold(card))}
  {#if told.length > 0}{@render rows(told)}{/if}
  {#if rest.length > 0}
    <p><Pieces pieces={[{ text: told.length > 0 ? also : "" }, ...others(rest)]} /></p>
  {/if}
{/snippet}
{#snippet rows(some: readonly Card[])}
  <Rows>
    {#each some as { name, href, picture, isCutout, line, where, home, unconfirmed } (href)}
      {@const look = figureOf("person", isCutout ? picture : undefined)}
      <ListRow
        {name}
        {href}
        {look}
        lines={[
          ...(line || unconfirmed
            ? [[{ text: [line, unconfirmed && "Unconfirmed"].filter(Boolean).join(". ") }]]
            : []),
          ...(where && !home ? [where.map((piece, at) => (at > 0 && piece.href ? { ...piece, text: spotName(piece.text) } : piece))] : []), // prettier-ignore
        ]}
        mark={look ? undefined : mark}
      />
    {/each}
  </Rows>
{/snippet}

{#if groups.every(({ home }) => !home)}{@render group(cards, "Also: ")}
{:else}
  {#each groups as { home, cards: own } (home?.href)}
    <Part level="h3" title={home?.name ?? `Elsewhere ${atPlace(region)}`} href={home?.href}>
      {@render group(own, home ? "Also here: " : "Also: ")}
    </Part>
  {/each}
{/if}

<style>
  p {
    max-width: 62rem;
    margin-top: var(--space-2);
    line-height: 1.6;
    text-wrap: pretty;
  }
</style>
