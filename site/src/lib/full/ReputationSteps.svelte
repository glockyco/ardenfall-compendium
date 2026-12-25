<script lang="ts">
  import Face from "./Face.svelte";
  import type { StepView } from "./factions.server.ts";
  import ListRow from "./ListRow.svelte";
  import Rows from "./Rows.svelte";

  /** What happens at some steps of a reputation, each below its piece of the line that all steps make. */
  const { steps }: { steps: readonly StepView[] } = $props();
</script>

<ul>
  {#each steps as { name, range, good, people, texts } (name)}
    <li style:--good="{good}%">
      <h3>{name} <small>{range}</small></h3>
      {#if people.length > 0}
        <Rows wide>
          {#each people as { name: who, href, picture, text }, at (at)}
            <ListRow name={who} {href} lines={[text]}>
              {#snippet mark()}<Face {picture} />{/snippet}
            </ListRow>
          {/each}
        </Rows>
      {/if}
      {#each texts as text (text)}<p>{text}</p>{/each}
    </li>
  {/each}
</ul>

<style>
  ul {
    --lead: 4.25rem;
    display: grid;
    /* Two beside each other on a wide page, like the parts below them. */
    grid-template-columns: repeat(
      auto-fill,
      minmax(min(max(20rem, (100% - var(--space-6)) / 2), 100%), 1fr)
    );
    gap: var(--space-4) var(--space-6);
  }
  li {
    padding-top: var(--space-3);
    background: linear-gradient(
        color-mix(in oklab, var(--tone-plant) var(--good), var(--tone-creature)) 0 0
      )
      0 0 / 100% 0.625rem no-repeat;
  }
  h3 {
    margin-bottom: var(--space-1);
    font-size: var(--title-3);
  }
  small {
    color: var(--ink-soft);
    font:
      400 var(--text-small) "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
  @media (max-width: 40rem) {
    ul {
      --lead: 3.5rem;
    }
  }
</style>
