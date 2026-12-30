<script lang="ts">
  import { useDone } from "./done.svelte.ts";
  import type { QuestRegion } from "./questlist.server.ts";
  import QuestRow from "./QuestRow.svelte";
  import Part from "./Part.svelte";

  interface Props {
    region: QuestRegion;
    /** Whether the reader wants to see only what is left. */
    isShort?: boolean;
  }
  /** The quests of a region below a picture of it. */
  const { region, isShort = false }: Props = $props();
  const { id, name, href, picture, quests } = $derived(region);
  const done = useDone();
  const count = $derived(quests.filter((quest) => done.has(quest.id)).length);
  const shown = $derived(isShort ? quests.filter((quest) => !done.has(quest.id)) : quests);
</script>

<Part
  {id}
  title={name}
  {href}
  {picture}
  note={count > 0
    ? `${count} of ${quests.length} done`
    : quests.length === 1
      ? "1 quest"
      : `${quests.length} quests`}
>
  <ul>
    {#each shown as quest (quest.id)}<QuestRow {quest} />{/each}
  </ul>
</Part>
