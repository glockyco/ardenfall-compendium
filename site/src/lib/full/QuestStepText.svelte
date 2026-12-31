<script lang="ts">
  import Doubt from "./Doubt.svelte";
  import ListRow from "./ListRow.svelte";
  import Pieces from "./Pieces.svelte";
  import QuestChoice from "./QuestChoice.svelte";
  import QuestStepText from "./QuestStepText.svelte";
  import Quote from "./Quote.svelte";
  import type { QuestStep } from "./quests.server.ts";
  import Rows from "./Rows.svelte";

  interface Props {
    step: QuestStep;
  }
  const { step }: Props = $props();
</script>

{#if step.unconfirmed}<p><Doubt text={step.unconfirmed} /></p>{/if}
{#each step.journal as line (line)}<Quote text={line} isSmall />{/each}
{#each step.hints as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
{#if step.options.length > 0}<QuestChoice options={step.options} />{/if}
{#if step.note}<p>{step.note}</p>{/if}
{#if step.anyOf.length > 0}{@render others("One of these is enough:", step.anyOf)}{/if}
{#if step.instead.length > 0}{@render others("You can do this instead:", step.instead)}{/if}

{#snippet others(text: string, steps: readonly QuestStep[])}
  <div class="flow">
    <p>{text}</p>
    <Rows>
      {#each steps as other, at (at)}
        <ListRow
          name={other.title}
          lines={other.lines}
          tags={other.isOptional ? [{ text: "Optional" }] : []}
          heading="h4"
        >
          <QuestStepText step={other} />
        </ListRow>
      {/each}
    </Rows>
  </div>
{/snippet}
