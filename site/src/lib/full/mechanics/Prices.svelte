<script lang="ts">
  import { character } from "#lib/build.ts";
  import { mixedAt } from "../../../../../pipeline/src/rules/scaling.ts";
  import { valueOf } from "../character/learned.svelte.ts";
  import YourCharacter from "../character/YourCharacter.svelte";
  import Bars from "./Bars.svelte";

  const WORTH = 100;
  const { trade } = character;
  const rate = $derived(mixedAt(trade, valueOf(trade.skill), valueOf(trade.attribute)));
  const asked = $derived(Math.round((WORTH * trade.asks) / rate));
  const paid = $derived(Math.round(WORTH * trade.pays * rate));
  const most = $derived(Math.max(asked, WORTH));
  const bars = $derived([
    { name: "You buy it for", share: asked / most, value: `${asked}`, unit: "Diyuul" },
    { name: "Its value", share: WORTH / most, value: `${WORTH}`, isPlain: true },
    { name: "You sell it for", line: [{ text: "Half as much for items the merchant doesn't normally trade in" }], share: paid / most, value: `${paid}`, unit: "Diyuul" }, // prettier-ignore
  ]);
</script>

<YourCharacter stats={[trade.attribute, trade.skill]} />
<div><Bars {bars} /></div>

<style>
  div {
    margin-top: var(--space-2);
  }
</style>
