<script lang="ts">
  import type { PageData } from "../../../routes/(full)/traits/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { described, titled } from "#lib/build.ts";
  import More from "../More.svelte";
  import Opening from "../Opening.svelte";
  import Page from "../Page.svelte";
  import Part from "../Part.svelte";
  import { iconUrl } from "../pictures.ts";
  import Title from "../Title.svelte";
  import { statAt, valueOf } from "./learned.svelte.ts";
  import Rewards from "./Rewards.svelte";

  type Trait = PageData["traits"][number];
  const { data }: { data: PageData } = $props();
  const FEW = 3;
  const NUMBERS = ["no", "one", "two", "three", "four", "five"];
  const opening = $derived(
    `You pick ${NUMBERS[data.picks] ?? data.picks} traits when you create your character. They open replies in conversations and don't change your attributes or skills.`,
  );
  const paid = $derived(data.traits.filter(({ rewards }) => rewards.length > 0));
  const plain = $derived(data.traits.filter(({ rewards }) => rewards.length === 0));
</script>

<Head title={titled("Traits")} description={described(opening)} path="/traits" />

{#snippet symbol({ icon, name, needs }: Trait)}
  {#if icon}<img src={iconUrl(icon)} alt="" width="96" height="96" />{/if}
  <h3>{name}</h3>
  {#if needs}
    <p class:lack={valueOf(needs.stat) < needs.points}>
      Needs {statAt(needs.stat).name}
      {needs.points}
    </p>
  {/if}
{/snippet}

<Page>
  {#snippet above()}
    <header>
      <Title name="Traits" />
      <Opening pieces={[{ text: opening }]} />
    </header>
  {/snippet}
  <Part id="rewards" title="Rewards">
    <ul class="paid">
      {#each paid as trait (trait.address)}
        <li id={trait.address}>
          <div class="trait">{@render symbol(trait)}</div>
          <Rewards rewards={trait.rewards.slice(0, FEW)} />
          {#if trait.rewards.length > FEW}
            <More title="{trait.rewards.length - FEW} more">
              <Rewards rewards={trait.rewards.slice(FEW)} />
            </More>
          {/if}
        </li>
      {/each}
    </ul>
  </Part>
  {#if plain.length > 0}
    <Part id="conversation" title="Only conversation">
      <p class="note">These open a few replies, but none of them brings a reward.</p>
      <ul class="plain">
        {#each plain as trait (trait.address)}
          <li id={trait.address} class="trait">{@render symbol(trait)}</li>
        {/each}
      </ul>
    </Part>
  {/if}
</Page>

<style>
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .paid {
    /* The rows below a trait stand in its column. */
    --columns: 1;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
    gap: var(--space-5);
  }
  .plain {
    grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
    gap: var(--space-3);
  }
  .trait {
    margin-bottom: var(--space-2);
  }
  .trait p {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .trait p.lack {
    color: var(--lack, var(--ink));
  }
  h3 {
    margin-top: var(--space-1);
  }
  img {
    display: block;
  }
  .plain img {
    width: 4rem;
    height: 4rem;
  }
  .note {
    margin-bottom: var(--space-3);
    color: var(--ink-soft);
  }
</style>
