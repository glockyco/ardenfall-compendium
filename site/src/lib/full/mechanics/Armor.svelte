<script lang="ts">
  import type { Drawings } from "../mechanics.server.ts";
  import { shareFor } from "../character/learned.svelte.ts";
  import YourCharacter from "../character/YourCharacter.svelte";
  import Bars from "./Bars.svelte";

  const { data }: { data: Drawings["armor"] } = $props();
  let worn = $state<string | null>("Reinforced");
  const set = $derived(data.sets.find(({ name }) => name === worn));
  const armor = $derived(
    set?.pieces.reduce((sum, { armor: own, scale }) => sum + own * shareFor(scale).times, 0) ?? 0,
  );
  const rounded = (value: number) => `${Math.round(value)}`;
  const most = $derived(Math.max(...data.hits.map(({ damage }) => damage)));
  const bars = $derived(
    data.hits.map(({ name, href, look, line, damage }) => {
      const hit = damage;
      const left = armor > 0 ? Math.max(hit - armor, hit * data.least) : hit;
      return {
        name,
        href,
        look,
        line: [{ text: line }],
        share: left / most,
        rest: (damage - left) / most,
        value: `${rounded(left)}`,
        unit: `of ${rounded(damage)}`,
      };
    }),
  );
</script>

<fieldset>
  <legend>Armor set</legend>
  {#each [null, ...data.sets.map(({ name }) => name)] as name (name)}
    <label><input type="radio" bind:group={worn} value={name} />{name ?? "Nothing"}</label>
  {/each}
</fieldset>
<YourCharacter stats={["heavy_armor", "light_armor"]} />
<p>
  {#if set}The {set.name} set reduces every hit by {rounded(armor)} damage. {set.way}{:else}Without
    armor, you take the full damage of every hit.{/if}
</p>
<Bars {bars} />

<style>
  fieldset {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    float: left;
    margin-right: var(--space-2);
    padding: 0;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  label {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    background: var(--panel);
    clip-path: var(--chipped);
    font: var(--font-name);
    cursor: pointer;
  }
  label:hover {
    background: var(--panel-raised);
  }
  label:has(:checked) {
    background: var(--panel-raised);
    box-shadow: inset 0 -4px var(--beam);
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--beam);
    outline-offset: -4px;
  }
  input {
    position: absolute;
    opacity: 0;
  }
  p {
    margin-block: var(--space-1) var(--space-3);
  }
</style>
