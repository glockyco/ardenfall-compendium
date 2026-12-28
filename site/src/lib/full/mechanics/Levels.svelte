<script lang="ts">
  import { character } from "#lib/build.ts";
  import { derivedAt } from "../../../../../pipeline/src/rules/scaling.ts";
  import type { Drawings } from "../mechanics.server.ts";
  import { valueOf } from "../character/learned.svelte.ts";
  import YourCharacter from "../character/YourCharacter.svelte";

  const { data }: { data: Drawings["levels"] } = $props();
  const ruleOf = (name: string) => character.derived.find((each) => each.name === name)!;
  const [health, mana, weight] = ["Health", "Mana", "Carry weight"].map(ruleOf);
  const steps = $derived(
    [1, ...data.map(({ level }) => level + 1)].map((level) => ({
      level,
      xp: data.find((each) => each.level === level - 1)?.xp,
      health: derivedAt(health!, level, valueOf),
      mana: derivedAt(mana!, level, valueOf),
      weight: derivedAt(weight!, level, valueOf),
    })),
  );
</script>

<YourCharacter stats={["endurance", "intelligence"]} />
<ol>
  {#each steps as { level, xp, health: own, mana: magic, weight: carried }, at (level)}
    <li style:--step={at}>
      <p class="xp">{xp === undefined ? "Start" : `+${xp} XP`}</p>
      <div class="step">
        <h3>Level {level}</h3>
        <p>{own} health</p>
        <p>{magic} Mana</p>
        <p>{carried} carry weight</p>
      </div>
    </li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    align-items: end;
    gap: 3px;
    margin-top: var(--space-2);
  }
  .xp {
    padding: 0 0 var(--space-1) var(--space-3);
    color: var(--link);
    font-weight: 800;
  }
  .step {
    min-height: calc(8rem + var(--step) * 2rem);
    padding: var(--space-2) var(--space-3);
    background: color-mix(in oklab, var(--bar) calc(var(--step) * 16%), var(--panel-raised));
    line-height: 1.4;
  }
  h3 {
    margin-bottom: var(--space-1);
    font-size: var(--title-4);
  }
  @media (max-width: 62rem) {
    ol {
      grid-template-columns: minmax(0, 1fr);
    }
    li {
      display: grid;
      grid-template-columns: 5rem minmax(0, 1fr);
      align-items: center;
    }
    .xp {
      padding: 0;
    }
    .step {
      display: grid;
      grid-template-columns: 1fr 1fr 1.3fr;
      min-height: 0;
      font-size: var(--text-small);
    }
    h3 {
      grid-column: 1 / -1;
    }
  }
</style>
