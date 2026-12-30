<script lang="ts">
  import More from "../More.svelte";
  import Part from "../Part.svelte";
  import { iconUrl } from "../pictures.ts";
  import type { TraitView } from "./creation.server.ts";
  import { statAt, valueOf } from "./learned.svelte.ts";
  import Pick from "./Pick.svelte";
  import Rewards from "./Rewards.svelte";

  interface Props {
    traits: readonly TraitView[];
    isPicked: (address: string) => boolean;
    /** Whether no more can be chosen until another one is given up. */
    isFull: boolean;
    onPick: (address: string) => void;
  }
  /** The traits with a reward first, and then those that only open replies. */
  const { traits, isPicked, isFull, onPick }: Props = $props();
  const FEW = 3;
  const paid = $derived(traits.filter(({ isPaid }) => isPaid));
  const plain = $derived(traits.filter(({ isPaid }) => !isPaid));
</script>

{#snippet head({ address, icon, name, needs }: TraitView, level: "h3" | "h4")}
  <div class="head">
    {#if icon}<img src={iconUrl(icon)} alt="" width="44" height="44" />{/if}
    <svelte:element this={level} class="name">{name}</svelte:element>
    <Pick {name} isPicked={isPicked(address)} {isFull} onPick={() => onPick(address)} />
  </div>
  {#if needs}
    <p class:lack={valueOf(needs.stat) < needs.points}>
      Needs {statAt(needs.stat).name}
      {needs.points}
    </p>
  {/if}
{/snippet}

<ul class="paid">
  {#each paid as trait (trait.address)}
    <li id={trait.address}>
      {@render head(trait, "h3")}
      <Rewards rewards={trait.rewards.slice(0, FEW)} />
      {#if trait.rewards.length > FEW}
        <More count={trait.rewards.length - FEW} title="{trait.rewards.length - FEW} more">
          <Rewards rewards={trait.rewards.slice(FEW)} />
        </More>
      {/if}
    </li>
  {/each}
</ul>
{#if plain.length > 0}
  <Part level="h3" title="Only replies">
    <p class="note">The replies of these traits give you a little XP, but no items or Diyuul.</p>
    <ul class="plain">
      {#each plain as trait (trait.address)}
        <li id={trait.address}>{@render head(trait, "h4")}</li>
      {/each}
    </ul>
  </Part>
{/if}

<style>
  ul {
    /* The rows below a trait stand in its column. */
    --columns: 1;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
    gap: var(--space-5);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .plain {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
    gap: var(--space-1) var(--space-5);
  }
  /* The name stands in one line with those of the rows below. */
  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 3rem;
  }
  .paid .head {
    margin-bottom: var(--space-3);
  }
  .name {
    flex: 1;
    margin: 0;
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  p {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .lack {
    color: var(--ink);
  }
  .note {
    margin-bottom: var(--space-2);
  }
</style>
