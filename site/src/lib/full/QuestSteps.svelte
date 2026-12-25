<script lang="ts">
  import ListRow from "./ListRow.svelte";
  import type { NumberedStep } from "./quests.server.ts";
  import QuestStepText from "./QuestStepText.svelte";
  import Rows from "./Rows.svelte";
  import Show from "./Show.svelte";

  interface Props {
    steps: readonly NumberedStep[];
    /** The number of the step that the map shows. */
    chosen: number | undefined;
    onShow: ((number: number) => void) | undefined;
  }
  const { steps, chosen, onShow }: Props = $props();
</script>

<Rows wide>
  {#each steps as step (step.number)}
    <ListRow
      id="step-{step.number}"
      name={step.title}
      lines={step.lines}
      tags={step.isOptional ? [{ text: "Optional" }] : []}
      heading="h3"
      isChosen={chosen === step.number}
    >
      {#snippet mark()}
        <Show
          number={step.number}
          name={step.title}
          isChosen={chosen === step.number}
          onShow={onShow && step.spots.length > 0 ? () => onShow(step.number) : undefined}
        />
      {/snippet}
      <QuestStepText {step} />
    </ListRow>
  {/each}
</Rows>
