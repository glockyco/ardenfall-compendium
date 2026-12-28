<script lang="ts">
  import { heard } from "#lib/guide/mechanics.ts";
  import Bars from "./Bars.svelte";

  const most = Math.max(...heard.map(({ from }) => from));
</script>

<p>How close you can get to a Hollow Horn from behind before it hears you:</p>
<Bars
  bars={heard.map(({ how, from }) => ({
    name: how,
    share: from / most,
    value: from === 0 ? "Never hears you" : `${from} m`,
  }))}
/>

<style>
  p {
    margin-bottom: var(--space-3);
    color: var(--ink-soft);
  }
</style>
