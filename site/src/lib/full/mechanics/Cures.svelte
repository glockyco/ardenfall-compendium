<script lang="ts">
  import { character } from "#lib/build.ts";
  import { derivedAt, textAt } from "../../../../../pipeline/src/rules/scaling.ts";
  import type { RuleDrawings } from "../gamerules.server.ts";
  import { levelOf, shareFor, valueOf } from "../character/learned.svelte.ts";
  import YourCharacter from "../character/YourCharacter.svelte";
  import Bars from "./Bars.svelte";

  /** What gives health back, against all the health that a new character has. */
  const { cures }: { cures: RuleDrawings["cures"] } = $props();
  const rule = character.derived.find(({ name }) => name === "Health")!;
  const all = $derived(derivedAt(rule, levelOf(), valueOf));
  const bars = $derived(
    cures.map(({ amount, grows, ...cure }) => {
      const restored = grows ? Number(/\d+/.exec(textAt(grows, shareFor))![0]) : amount;
      return { ...cure, share: restored === null ? 1 : restored / all, value: restored === null ? "All" : `${restored}` }; // prettier-ignore
    }),
  );
</script>

<YourCharacter stats={[...rule.attributes, "alchemy"]} />
<p>At level 1 you have {all} health.</p>
<Bars {bars} />

<style>
  p {
    margin-block: var(--space-1) var(--space-3);
    color: var(--ink-soft);
  }
</style>
