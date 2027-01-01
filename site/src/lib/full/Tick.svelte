<script lang="ts">
  import { useDone } from "./done.svelte.ts";
  import TickBox from "./TickBox.svelte";

  /** The box in which a reader ticks a quest. It needs scripts, so it shows once they run. */
  interface Props {
    quest: string;
    name: string;
    /** Whether the word stands beside the box, where nothing else says what it is for. */
    isNamed?: boolean;
  }
  const { quest, name, isNamed = false }: Props = $props();
  const done = useDone();
</script>

<TickBox
  isOn={done.has(quest)}
  onchange={() => done.toggle(quest)}
  label="{name}: done"
  word={isNamed ? "Done" : undefined}
  title="Saved in this browser"
  isReady={done.isReady}
/>
