<script lang="ts">
  import { character } from "#lib/build.ts";
  import { lockChance } from "../../../../../pipeline/src/rules/scaling.ts";
  import { valueOf } from "../character/learned.svelte.ts";
  import YourCharacter from "../character/YourCharacter.svelte";

  const { data }: { data: { levels: readonly string[]; icon: string } } = $props();
  const { skill, attribute } = character.locks;
  const rows = $derived(
    character.locks.levels
      .filter(({ name }) => data.levels.includes(name))
      .map((level) => {
        const { real, shown } = lockChance(
          character.locks,
          level,
          valueOf(skill),
          valueOf(attribute),
        );
        return { name: level.name, from: level.from.skill, chance: real, shown };
      }),
  );
</script>

<YourCharacter stats={[skill, attribute]} />
<ul>
  {#each rows as { name, from, chance, shown } (name)}
    {@const opened = Math.round(chance * 10)}
    <li>
      <p class="name">{name}</p>
      <div class="tries" aria-hidden="true">
        {#each { length: 10 } as _, at (at)}
          <img class:broken={at >= opened} src={data.icon} alt="" width="40" height="40" />
        {/each}
      </div>
      <p class="value">
        {#if chance > 0}
          {Math.round(chance * 100)}%<small>The game shows {Math.round(shown * 100)}%</small>
        {:else}<small>Needs Thievery {from}</small>{/if}
      </p>
    </li>
  {/each}
</ul>

<style>
  ul {
    margin-top: var(--space-2);
  }
  li {
    display: grid;
    grid-template: "name tries value" auto / 10rem minmax(0, 1fr) 11rem;
    align-items: center;
    gap: var(--space-1) var(--space-4);
    padding-block: var(--space-2);
    border-top: 1px solid var(--line);
  }
  .name {
    grid-area: name;
    font: var(--font-group);
  }
  .tries {
    grid-area: tries;
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    justify-items: center;
    max-width: 40rem;
  }
  img {
    max-width: 100%;
    height: auto;
    transition: opacity var(--quick);
  }
  /* A failed try breaks the lockpick. */
  .broken {
    opacity: 0.22;
    filter: grayscale(1);
  }
  .value {
    grid-area: value;
    font: var(--font-name);
    text-align: right;
  }
  small {
    display: block;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  @media (max-width: 62rem) {
    li {
      grid-template: "name value" auto "tries tries" auto / minmax(0, 1fr) auto;
    }
  }
</style>
