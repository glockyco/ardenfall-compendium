<script lang="ts">
  import { character } from "#lib/build.ts";
  import { derivedAt, textAt } from "../../../../../pipeline/src/rules/scaling.ts";
  import type { Drawings } from "../mechanics.server.ts";
  import { shareFor, valueOf } from "../character/learned.svelte.ts";
  import YourCharacter from "../character/YourCharacter.svelte";
  import Bars from "./Bars.svelte";

  const { data }: { data: Drawings["healing"] } = $props();
  const { potion, meat, anduli, seconds, sparks, zoa, chasa } = $derived(data);
  const rule = character.derived.find(({ name }) => name === "Health")!;
  const all = $derived(derivedAt(rule, 1, valueOf));
  const restored = $derived(Number(/\d+/.exec(textAt(potion.effect, shareFor))?.[0]));
  const bars = $derived([
    {
      ...potion,
      share: restored / all,
      value: `${restored}`,
    },
    { ...meat, line: [{ text: `In ${seconds} seconds` }], share: meat.health / all, value: `${meat.health}` }, // prettier-ignore
    { ...anduli, line: [{ text: `In ${seconds} seconds` }], share: anduli.health / all, value: `${anduli.health}` }, // prettier-ignore
    {
      ...sparks,
      share: 50 / all,
      value: "About 50",
    },
    {
      ...zoa,
      share: 1,
      value: "All",
    },
    {
      ...chasa,
      share: 1,
      value: "All",
    },
  ]);
</script>

<YourCharacter stats={["endurance", "alchemy"]} />
<p class="scale">At level 1 you have {all} health.</p>
<Bars {bars} />

<style>
  .scale {
    margin-block: var(--space-1) var(--space-3);
    color: var(--ink-soft);
  }
</style>
