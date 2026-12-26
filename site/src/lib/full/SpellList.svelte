<script lang="ts">
  import Cards from "./Cards.svelte";
  import Chips from "./Chips.svelte";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import type { School, SpellCard } from "./spells.server.ts";
  import Title from "./Title.svelte";

  const { schools }: { schools: readonly School[] } = $props();
  const cardsOf = (cards: readonly SpellCard[]) =>
    cards.map((card) => ({ ...card, kind: "finds" }));
</script>

<Page>
  <Title name="Spells" />
  <Chips
    label="On this page"
    chips={schools.map(({ id, title, sure }) => ({ href: `#${id}`, title, count: sure.length }))}
  />
  <More title="Casting spells">
    <ul>
      <li>
        <strong>Slate or scroll:</strong> select it in your inventory and press a number key to put it
        in a quickslot. Outside the inventory, the same key casts it. A scroll is gone after one use.
      </li>
      <li>
        <strong>Stave:</strong> equip it like a weapon. The left mouse button casts its primary spell
        and the right one its secondary spell.
      </li>
    </ul>
  </More>
  {#each schools as { id, title, sure, unsure } (id)}
    <Part {id} {title}>
      <Cards items={cardsOf(sure)} isFlat />
      {#if unsure.length > 0}
        <More title="{unsure.length} unconfirmed"><Cards items={cardsOf(unsure)} isFlat /></More>
      {/if}
    </Part>
  {/each}
</Page>

<style>
  ul {
    display: grid;
    gap: var(--space-1);
  }
  li {
    max-width: 44rem;
  }
</style>
