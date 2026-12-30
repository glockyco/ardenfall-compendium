<script lang="ts">
  import ListRow from "./ListRow.svelte";
  import type { NumberedStep } from "./quests.server.ts";
  import QuestStepText from "./QuestStepText.svelte";
  import Rows from "./Rows.svelte";

  const { steps }: { steps: readonly NumberedStep[] } = $props();
</script>

<Rows>
  {#each steps as step (step.number)}
    <ListRow
      id="step-{step.number}"
      name={step.title}
      called="step {step.number}"
      lines={step.lines}
      tags={step.isOptional ? [{ text: "Optional" }] : []}
      heading="h3"
    >
      <!-- As the pin on the map. -->
      {#snippet mark()}<b>{step.number}</b>{/snippet}
      <QuestStepText {step} />
    </ListRow>
  {/each}
</Rows>

<style>
  b {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 50%;
    background: var(--ink);
    color: var(--ink-dark);
    font:
      800 1rem/1 "Alegreya Sans",
      "Alegreya Sans Fallback",
      sans-serif;
  }
</style>
